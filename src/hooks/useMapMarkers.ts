"use client";

import { useEffect, useRef } from "react";
import * as maptilersdk from "@maptiler/sdk";
import { Point } from "@/src/types/point";
import { ICON_PATHS } from "@/src/components/AppIcon";

type Props = {
  map: maptilersdk.Map | null;
  points: Point[];
  activeCategory: Point["category"] | null;
  viewedIds: number[];
  savedIds?: number[];
  lang?: "he" | "en";
  searchQuery?: string;
};

const getPersistedViewed = () => {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("jseed_viewed_points");
    if (stored) {
      try {
        return new Set<number>(JSON.parse(stored));
      } catch (e) {}
    }
  }
  return new Set<number>();
};

const globalClickedPoints = getPersistedViewed();
const reportedViewsThisSession = new Set<number>();

const persistViewedPoint = (id: number) => {
  globalClickedPoints.add(id);
  if (typeof window !== "undefined") {
    localStorage.setItem(
      "jseed_viewed_points",
      JSON.stringify(Array.from(globalClickedPoints))
    );
  }
};

function updateGroupedIconElement(
  el: HTMLElement,
  category: string,
  isViewed: boolean,
  zoom: number,
  count: number
) {
  const iconUrl =
    category === "chai_support"
      ? "/icons/ui/participants/default.png"
      : `/icons/categories/${category}/${isViewed ? "viewed" : "default"}.png`;

  let baseSize = 16;
  if (zoom >= 15) {
    baseSize = 34;
  } else if (zoom >= 11) {
    baseSize = 26;
  } else if (zoom >= 6) {
    baseSize = 20;
  }

  const badgeSize = baseSize < 20 ? 14 : baseSize < 28 ? 16 : 20;
  const badgeFontSize = baseSize < 20 ? 9 : baseSize < 28 ? 10 : 12;
  const badgeOffset = baseSize < 20 ? -3 : baseSize < 28 ? -4 : -6;

  const badgeHtml =
    count > 1
      ? `<div style="position: absolute; top: ${badgeOffset}px; right: ${badgeOffset}px; background: #fbbf24; color: #000; border-radius: 50%; width: ${badgeSize}px; height: ${badgeSize}px; display: flex; align-items: center; justify-content: center; font-size: ${badgeFontSize}px; font-weight: 900; border: 1.5px solid #111827; box-shadow: 0 2px 4px rgba(0,0,0,0.5); z-index: 10;">${count}</div>`
      : "";

  el.style.width = `${baseSize}px`;
  el.style.height = `${baseSize}px`;
  el.style.cursor = "pointer";

  el.innerHTML = `
    <div class="leaflet-marker-icon" style="position: relative; width: ${baseSize}px; height: ${baseSize}px; transition: width 0.2s ease-out, height 0.2s ease-out;">
      <img src="${iconUrl}" style="width: 100%; height: 100%; object-fit: contain; pointer-events: none;" />
      ${badgeHtml}
    </div>
  `;
}

function createArcLngLat(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): [number, number][] {
  const coords: [number, number][] = [];
  const numPoints = 50;

  const midLat = (startLat + endLat) / 2;
  const midLng = (startLng + endLng) / 2;

  const dLat = endLat - startLat;
  const dLng = endLng - startLng;
  const distance = Math.sqrt(dLat * dLat + dLng * dLng);
  if (distance === 0) return coords;

  const curveOffset = distance * 0.2;

  const perpLat = -dLng;
  const perpLng = dLat;
  const length = Math.sqrt(perpLat * perpLat + perpLng * perpLng);

  const controlLat = midLat + (perpLat / length) * curveOffset;
  const controlLng = midLng + (perpLng / length) * curveOffset;

  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints;
    const u = 1 - t;
    const lat = u * u * startLat + 2 * u * t * controlLat + t * t * endLat;
    const lng = u * u * startLng + 2 * u * t * controlLng + t * t * endLng;
    coords.push([lng, lat]);
  }
  return coords;
}

function isBehindGlobe(
  mapCenter: maptilersdk.LngLat,
  markerLngLat: [number, number]
) {
  const dLat = ((markerLngLat[1] - mapCenter.lat) * Math.PI) / 180;
  const dLng = ((markerLngLat[0] - mapCenter.lng) * Math.PI) / 180;
  const lat1 = (mapCenter.lat * Math.PI) / 180;
  const lat2 = (markerLngLat[1] * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return c > Math.PI / 2.2;
}

export function useMapMarkers({
  map,
  points,
  activeCategory,
  viewedIds = [],
  savedIds = [],
  lang = "he",
  searchQuery = "",
}: Props) {
  const activeMarkersRef = useRef<maptilersdk.Marker[]>([]);
  const markerElementsRef = useRef<{ el: HTMLElement; lngLat: [number, number] }[]>([]);
  const markersByPointIdRef = useRef<{
    [key: number]: { marker: maptilersdk.Marker; openModal: (preferredPointId?: number) => void };
  }>({});
  const activePopupRef = useRef<maptilersdk.Popup | null>(null);

  const pendingUrlPointIdRef = useRef<number | null>(null);
  const lastHandledUrlPointIdRef = useRef<number | null>(null);

  if (typeof window !== "undefined") {
    const initialPoint = new URLSearchParams(window.location.search).get("point");
    if (initialPoint && !Number.isNaN(Number(initialPoint))) {
      (window as any).__jseedSkipAutoCenter = true;
    }
  }

  useEffect(() => {
    const styleId = "jseed-smart-popups-globe-v1";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.innerHTML = `
        .maplibregl-popup.headless-popup, .leaflet-popup.headless-popup { margin: 0 !important; z-index: 2000 !important; }
        .headless-popup .maplibregl-popup-content, .headless-popup .leaflet-popup-content-wrapper { background: transparent !important; box-shadow: none !important; padding: 0 !important; overflow: visible !important; }
        .headless-popup .maplibregl-popup-tip, .headless-popup .leaflet-popup-tip-container { display: none !important; }
        .jseed-custom-modal { position: absolute; background: #111827; border: 1px solid #374151; border-radius: 12px; padding: 15px; box-shadow: 0 4px 20px rgba(0,0,0,0.6); color: white; z-index: 1000; cursor: default; width: 400px; max-height: 65vh; overflow-y: auto; overflow-x: hidden; }
        .jseed-custom-modal::-webkit-scrollbar,
        .point-desc-container::-webkit-scrollbar,
        .comments-section::-webkit-scrollbar { width: 6px; }
        .jseed-custom-modal::-webkit-scrollbar-track,
        .point-desc-container::-webkit-scrollbar-track,
        .comments-section::-webkit-scrollbar-track { background: #000000; border-radius: 8px; }
        .jseed-custom-modal::-webkit-scrollbar-thumb,
        .point-desc-container::-webkit-scrollbar-thumb,
        .comments-section::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 8px; }
        @media (max-width: 450px) { .jseed-custom-modal { width: 320px; } }
        .jseed-modal-tip { position: absolute; width: 0; height: 0; border-style: solid; }
        .jseed-modal-up { bottom: 25px; left: 0; transform: translateX(-50%); }
        .jseed-modal-up .jseed-modal-tip { bottom: -8px; left: 50%; transform: translateX(-50%); border-width: 8px 8px 0 8px; border-color: #111827 transparent transparent transparent; }
        .jseed-modal-down { top: 25px; left: 0; transform: translateX(-50%); }
        .jseed-modal-down .jseed-modal-tip { top: -8px; left: 50%; transform: translateX(-50%); border-width: 0 8px 8px 8px; border-color: transparent transparent #111827 transparent; }
        .jseed-modal-left { top: 0; right: 25px; transform: translateY(-50%); }
        .jseed-modal-left .jseed-modal-tip { right: -8px; top: 50%; transform: translateY(-50%); border-width: 8px 0 8px 8px; border-color: transparent transparent transparent #111827; }
        .jseed-modal-right { top: 0; left: 25px; transform: translateY(-50%); }
        .jseed-modal-right .jseed-modal-tip { left: -8px; top: 50%; transform: translateY(-50%); border-width: 8px 8px 8px 0; border-color: transparent #111827 transparent transparent; }
      `;
      document.head.appendChild(style);
    }
  }, []);

  function createPopupNode(
    point: Point,
    isSaved: boolean,
    mapInstance: maptilersdk.Map
  ) {
    const container = document.createElement("div");
    container.style.fontFamily = "sans-serif";

    const isMobile = window.innerWidth < 450;
    const textMaxHeight = isMobile ? "200px" : "350px";
    const isHe = lang === "he";
    container.dir = isHe ? "rtl" : "ltr";

    const displayName = isHe ? point.name : point.name_en || point.name;
    const displayDesc = isHe
      ? point.description
      : point.description_en || point.description;

    const display = (val: string | null | undefined) =>
      val && val.trim() !== "" ? val : "-";

    if (point.category === "chai_support") {
      container.innerHTML = `
          <div dir="${isHe ? "rtl" : "ltr"}" style="width: 100%; text-align: center; padding: 15px 5px;">
            <div style="background: rgba(251, 191, 36, 0.1); display: inline-flex; padding: 14px; border-radius: 50%; margin-bottom: 12px; border: 1px solid rgba(251,191,36,0.3);">
                <img src="/icons/ui/participants/default.png" alt="Support" style="width: 34px; height: 34px; object-fit: contain;" />
            </div>
            <h3 style="font-size: 15px; font-weight: bold; color: #fbbf24; margin-bottom: 6px;">
                ${isHe ? "גם אני השתתפתי ביוזמה:" : "I also participated in:"}
            </h3>
            <p style="font-size: 18px; color: #f9fafb; font-weight: 900; line-height: 1.3;">
                "${display(displayName)}"
            </p>
          </div>
        `;
      return container;
    }

    const t = {
      desc: isHe ? "תיאור:" : "Description:",
      loc: isHe ? "מיקום:" : "Location:",
      link: isHe ? "קישור:" : "Website:",
      visit: isHe ? "למעבר לאתר" : "Visit Website",
      saves: isHe ? "שמירות" : "Saves",
      nav: isHe ? "נווט לשם" : "Navigate",
      shareTip: isHe ? "שתף קישור" : "Share Link",
      reportTip: isHe ? "דווח על בעיה" : "Report Issue",
      copiedMsg: isHe ? "הקישור הועתק בהצלחה!" : "Link copied successfully!",
      reportMsg: isHe
        ? "מה הבעיה בגרעין זה? (למשל: סגור, מידע שגוי, ספאם)"
        : "What is the issue? (e.g., Closed, Wrong info, Spam)",
      reportSuccess: isHe
        ? "תודה! הדיווח נשלח למנהלי האתר."
        : "Thank you! The report has been sent.",
      loginReq: isHe
        ? "צריך להתחבר כדי לשמור נקודות"
        : "Please log in to save seeds",
      waText: isHe
        ? "תראו איזה Seed מצאתי ב-JSeed!"
        : "Check out this Seed I found on JSeed!",
      participants: isHe ? "השתתפות" : "Join",
      creation: isHe ? "יצירה" : "Create",
      commentsTitle: isHe ? "תגובות" : "Comments",
      addCommentPlaceholder: isHe ? "כתוב תגובה..." : "Write a comment...",
      send: isHe ? "שלח" : "Send",
      loginToComment: isHe ? "יש להתחבר כדי להגיב" : "Log in to comment",
    };

    container.addEventListener("click", (e) => e.stopPropagation());
    container.addEventListener("wheel", (e) => e.stopPropagation());

    const isChai = point.category === "chai";
    const allowComments = (point as any).allowComments !== false;

    const saveIconSrc = isSaved ? "/icons/ui/save/active.png" : "/icons/ui/save/default.png";
    const joinIconSrc = "/icons/ui/participants/default.png";
    const createIconSrc = "/icons/ui/seed/default.png";
    const commentsIconSrc = "/icons/ui/comments/comments.png";

    const headerHtml = `
      <div style="position: relative; padding-top: 10px; margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid #374151;">
        <div style="display: flex; align-items: flex-start; gap: 8px; padding: ${isHe ? "0 15px 0 30px" : "0 30px 0 15px"};">
          <div style="background: rgba(255, 255, 255, 0.1); border-radius: 50%; padding: 4px; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px;">
            <img src="/icons/categories/${point.category}/active.png" alt="${point.category}" style="width: 18px; height: 18px; object-fit: contain;" />
          </div>
          <div class="point-title" style="font-weight: bold; font-size: 16px; color: #f9fafb; text-align: ${isHe ? "right" : "left"}; flex-grow: 1; overflow: hidden; text-overflow: ellipsis; white-space: normal; line-height: 1.3; margin-top: 5px;">
            ${display(displayName)}
          </div>
        </div>
      </div>
    `;

    const imagesList =
      point.imageUrls && point.imageUrls.length > 0
        ? point.imageUrls
        : point.imageUrl
          ? [point.imageUrl]
          : [];
    const imagesJsonStr = JSON.stringify(imagesList)
      .replace(/'/g, "&apos;")
      .replace(/"/g, "&quot;");

    let imageHtml = "";
    const verticalImgStyle = `width: 100%; aspect-ratio: 9/16; max-height: 280px; object-fit: cover; border-radius: 8px; background: #000; cursor: pointer;`;

    if (imagesList.length === 1) {
      imageHtml = `<img src="${imagesList[0]}" class="map-lightbox-trigger point-image-container" data-images="${imagesJsonStr}" data-index="0" style="${verticalImgStyle} margin-bottom: 8px;" title="לחץ להגדלה" />`;
    } else if (imagesList.length > 1) {
      imageHtml = `
        <div class="point-image-container" style="position: relative; width: 100%; aspect-ratio: 9/16; max-height: 280px; border-radius: 8px; overflow: hidden; margin-bottom: 8px; background: #000;">
          ${imagesList
            .map(
              (src, i) =>
                `<img class="carousel-slide-${point.id} map-lightbox-trigger" data-images="${imagesJsonStr}" data-index="${i}" src="${src}" style="width: 100%; height: 100%; object-fit: cover; position: absolute; top: 0; left: 0; display: ${i === 0 ? "block" : "none"}; cursor: pointer;" title="לחץ להגדלה" />`
            )
            .join("")}
          <button class="carousel-prev-${point.id}" style="position: absolute; ${isHe ? "left" : "right"}: 4px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.6); color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer; z-index: 10; display: flex; align-items: center; justify-content: center; font-size: 10px;">${isHe ? "❮" : "❯"}</button>
          <button class="carousel-next-${point.id}" style="position: absolute; ${isHe ? "right" : "left"}: 4px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.6); color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer; z-index: 10; display: flex; align-items: center; justify-content: center; font-size: 10px;">${isHe ? "❯" : "❮"}</button>
          <div style="position: absolute; bottom: 6px; left: 50%; transform: translateX(-50%); display: flex; gap: 4px; z-index: 10; flex-direction: ${isHe ? "row-reverse" : "row"};">
            ${imagesList
              .map(
                (_, i) =>
                  `<div class="carousel-dot-${point.id}" data-index="${i}" style="width: 6px; height: 6px; border-radius: 50%; background: ${i === 0 ? "#ffffff" : "rgba(255,255,255,0.4)"}; cursor: pointer;"></div>`
              )
              .join("")}
          </div>
        </div>
      `;
    }

    let currentSavedCount = point._count?.savedBy || 0;

    const participantsCount = points.filter(
      (p) =>
        p.category === "chai_support" &&
        (p.parentId === point.id || (p.name || "").trim() === (point.name || "").trim())
    ).length;

    const creationsCount = points.filter(
      (p) =>
        p.category === "chai" &&
        p.id !== point.id &&
        (p.parentId === point.id || (p.name || "").trim() === (point.name || "").trim())
    ).length;

    const baseUrl = window.location.origin;
    const shareUrl = `${baseUrl}/?point=${point.id}`;

    const shareFallbackSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
    const reportFallbackSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;

    container.innerHTML = `
      <div dir="${isHe ? "rtl" : "ltr"}" style="width: 100%; height: 100%; text-align: ${isHe ? "right" : "left"};">
        ${headerHtml}
        ${imageHtml}
        
        <div class="point-desc-container" style="max-height: ${textMaxHeight}; overflow-y: auto; padding-${isHe ? "right" : "left"}: 5px; font-size: 14px; color: #d1d5db;">
          <div style="margin-bottom: 10px;">
              <div style="margin-bottom: 4px;">
                  <strong style="color: #f9fafb;">${t.desc}</strong> 
              </div>
              <span style="white-space: pre-wrap; line-height: 1.5;">${display(displayDesc)}</span>
          </div>
          <div style="margin-bottom: 6px;"><strong style="color: #f9fafb;">${t.loc}</strong> <span dir="auto">${display(point.address)}</span></div>
          <div style="margin-bottom: 6px;"><strong style="color: #f9fafb;">${t.link}</strong> ${point.website ? `<a href="${point.website}" target="_blank" class="point-website-link" data-id="${point.id}" style="color: #fbbf24; text-decoration: none;">${t.visit}</a>` : "-"}</div>
        </div>
        
        <div style="margin-top: 8px; border-top: 1px solid #374151; padding-top: 8px; display: flex; flex-direction: column; gap: 8px;">
          <div style="margin-top: 4px; display: flex; justify-content: space-between; align-items: center; gap: 4px;">
            
            <button class="save-point-btn" style="background: none; border: none; cursor: pointer; padding: 0; display: flex; align-items: center; gap: 4px; transition: opacity 0.2s;" title="שמור נקודה">
              <img src="${saveIconSrc}" alt="Save" style="width: 18px; height: 18px; object-fit: contain;" />
              <span class="saved-count-text" style="font-size: 11px; color: #9ca3af; font-weight: bold;">
                ${currentSavedCount} ${t.saves}
              </span>
            </button>

            ${
              isChai
                ? `
            <button class="join-chai-fast-btn" style="background: none; border: none; cursor: pointer; padding: 0; display: flex; align-items: center; gap: 4px; transition: opacity 0.2s;" title="הצטרף לתמיכה ביוזמה מהמיקום שלי">
               <img src="${joinIconSrc}" alt="Join" style="width: 18px; height: 18px; object-fit: contain; pointer-events: none;" />
               <span style="font-size: 11px; color: #9ca3af; font-weight: bold;">
                  <span class="participants-count-text">${participantsCount}</span> ${t.participants}
               </span>
            </button>

            <button class="add-chai-btn" style="background: none; border: none; cursor: pointer; padding: 0; display: flex; align-items: center; gap: 4px; transition: opacity 0.2s;" title="הוסף עשייה מפורטת ליוזמה זו">
               <img src="${createIconSrc}" alt="Create" style="width: 18px; height: 18px; object-fit: contain; pointer-events: none;" />
               <span style="font-size: 11px; color: #9ca3af; font-weight: bold;">
                  <span class="creations-count-text">${creationsCount}</span> ${t.creation}
               </span>
            </button>
            `
                : ""
            }

           ${
             allowComments
               ? `
            <button class="toggle-comments-btn" style="background: none; border: none; cursor: pointer; padding: 0; display: flex; align-items: center; gap: 4px; transition: opacity 0.2s;" title="הצג תגובות">
              <img src="${commentsIconSrc}" alt="Comments" style="width: 18px; height: 18px; object-fit: contain;" />
              <span class="comments-count" style="font-size: 11px; color: #9ca3af; font-weight: bold;">
                ${t.commentsTitle}
              </span>
            </button>
            `
               : ""
           }
          </div>
        </div>

        ${
          allowComments
            ? `
        <div class="comments-section" style="display: none; margin-top: 8px; max-height: 160px; overflow-y: auto; background: rgba(0,0,0,0.3); border-radius: 8px; padding: 8px;">
          <div class="comments-list" style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px;">
          </div>
          
          <div style="display: flex; gap: 6px;">
            <input type="text" class="new-comment-input" placeholder="${t.addCommentPlaceholder}" style="flex: 1; background: #1f2937; border: 1px solid #374151; border-radius: 6px; padding: 6px 10px; font-size: 12px; color: white; outline: none;" />
            <button class="send-comment-btn" style="background: none; border: none; color: #fbbf24; font-weight: bold; font-size: 13px; cursor: pointer; padding: 0 4px;">${t.send}</button>
          </div>
        </div>
        `
            : ""
        }

        <div style="display: flex; justify-content: space-around; margin-top: 10px; padding-top: 8px; border-top: 1px solid #374151;">
          ${
            !isChai
              ? `
          <a href="https://waze.com/ul?ll=${point.latitude},${point.longitude}&navigate=yes" target="_blank" style="text-decoration: none; display: flex; align-items: center;" title="${t.nav}">
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="#05c8f6" viewBox="0 0 16 16"><path d="M4 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm10 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM1.777 5.093c.123-.38.272-.733.447-1.053C2.81 2.915 3.86 2 5.25 2h5.5c1.39 0 2.44.915 3.026 2.04.175.32.324.672.447 1.053C14.743 6.134 15 7.155 15 8.125V11a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H4v1a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V8.125c0-.97.257-1.99.777-3.032ZM3.7 5.021a1.5 1.5 0 0 0-1.187 1.5V7h10.974v-.479a1.5 1.5 0 0 0-1.187-1.5l-4.22-.844a1.5 1.5 0 0 0-.86 0l-4.22.844Z"/></svg>
          </a>
          `
              : ""
          }
          <button class="native-share-btn" style="background: none; border: none; cursor: pointer; display: flex; align-items: center; padding: 0;" title="${t.shareTip}">
            ${
              ICON_PATHS.shares?.default
                ? `<img src="${ICON_PATHS.shares.default}" alt="Share" class="share-icon-img" style="width: 18px; height: 18px; object-fit: contain;" />`
                : shareFallbackSvg
            }
          </button>
          <button class="report-btn" style="background: none; border: none; cursor: pointer; display: flex; align-items: center; padding: 0;" title="${t.reportTip}">
            ${
              ICON_PATHS.report?.default
                ? `<img src="${ICON_PATHS.report.default}" alt="Report" class="report-icon-img" style="width: 18px; height: 18px; object-fit: contain;" />`
                : reportFallbackSvg
            }
          </button>
        </div>
      </div>
    `;

    // Fallback נקי ל-SVG אם התמונות עדיין לא הועלו ל-public/img/icons/
    const shareImg = container.querySelector(".share-icon-img") as HTMLImageElement | null;
    if (shareImg) {
      shareImg.onerror = () => {
        shareImg.outerHTML = shareFallbackSvg;
      };
    }
    const reportImg = container.querySelector(".report-icon-img") as HTMLImageElement | null;
    if (reportImg) {
      reportImg.onerror = () => {
        reportImg.outerHTML = reportFallbackSvg;
      };
    }

    const toggleCommentsBtn = container.querySelector(".toggle-comments-btn") as HTMLButtonElement;
    const commentsSection = container.querySelector(".comments-section") as HTMLElement;
    const commentsList = container.querySelector(".comments-list") as HTMLElement;
    const commentInput = container.querySelector(".new-comment-input") as HTMLInputElement;
    const sendCommentBtn = container.querySelector(".send-comment-btn") as HTMLButtonElement;
    const commentsCountSpan = container.querySelector(".comments-count") as HTMLSpanElement;

    let commentsLoaded = false;
    let currentUserId: string | null = null;

    const checkSession = async () => {
      if (currentUserId !== null) return;
      try {
        const res = await fetch("/api/auth/session");
        const session = await res.json();
        if (session?.user?.id) currentUserId = session.user.id;
      } catch (e) {}
    };

    const fetchComments = async () => {
      await checkSession();
      try {
        const res = await fetch(`/api/comments?pointId=${point.id}`);
        if (res.ok) {
          const data = await res.json();
          commentsCountSpan.innerText = `${data.length} ${t.commentsTitle}`;
          commentsList.innerHTML = "";

          if (data.length === 0) {
            commentsList.innerHTML = `<div style="color: #9ca3af; font-size: 11px; text-align: center; padding: 4px;">אין עדיין תגובות. היה הראשון להגיב!</div>`;
          } else {
            data.forEach((c: any) => {
              const item = document.createElement("div");
              item.style.cssText =
                "background: #1f2937; border: 1px solid #374151; border-radius: 6px; padding: 6px; font-size: 11px;";

              const isOwner = currentUserId && c.userId === currentUserId;
              const dateStr = new Date(c.createdAt).toLocaleDateString("he-IL");

              item.innerHTML = `
                <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
                  <strong style="color: #fbbf24;">${c.user?.name || "משתמש"}</strong>
                  <span style="color: #6b7280; font-size: 9px;">${dateStr}</span>
                </div>
                <div class="comment-content" style="color: #e5e7eb; word-break: break-word; margin-bottom: 4px;">${c.content}</div>
                ${
                  isOwner
                    ? `
                  <div style="display: flex; gap: 8px; justify-content: flex-end; border-top: 1px solid #374151; padding-top: 4px; margin-top: 4px;">
                    <button class="edit-comment-btn" data-id="${c.id}" data-content="${c.content.replace(/"/g, "&quot;")}" style="background: none; border: none; color: #60a5fa; cursor: pointer; font-size: 10px; padding: 0;">ערוך</button>
                    <button class="delete-comment-btn" data-id="${c.id}" style="background: none; border: none; color: #f87171; cursor: pointer; font-size: 10px; padding: 0;">מחק</button>
                  </div>
                `
                    : ""
                }
              `;

              if (isOwner) {
                const delBtn = item.querySelector(".delete-comment-btn") as HTMLButtonElement;
                delBtn.onclick = async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (confirm("האם אתה בטוח שברצונך למחוק את התגובה?")) {
                    try {
                      const delRes = await fetch(`/api/comments?id=${c.id}`, {
                        method: "DELETE",
                      });
                      if (delRes.ok) fetchComments();
                    } catch (err) {
                      alert("שגיאה במחיקה");
                    }
                  }
                };

                const editBtn = item.querySelector(".edit-comment-btn") as HTMLButtonElement;
                editBtn.onclick = (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const newContent = prompt(
                    "ערוך את התגובה:",
                    editBtn.getAttribute("data-content") || ""
                  );
                  if (newContent && newContent.trim() !== "" && newContent !== c.content) {
                    fetch(`/api/comments`, {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ commentId: c.id, content: newContent }),
                    })
                      .then((res) => {
                        if (res.ok) fetchComments();
                        else alert("שגיאה בעריכה");
                      })
                      .catch(() => alert("שגיאה בעריכה"));
                  }
                };
              }

              commentsList.appendChild(item);
            });
          }
        }
      } catch (err) {}
    };

    if (toggleCommentsBtn && commentsSection) {
      toggleCommentsBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = commentsSection.style.display === "block";
        commentsSection.style.display = isOpen ? "none" : "block";
        toggleCommentsBtn.style.color = isOpen ? "#9ca3af" : "#fbbf24";
        if (!isOpen && !commentsLoaded) {
          fetchComments();
          commentsLoaded = true;
        }
      };
    }

    const postComment = async () => {
      await checkSession();
      const content = commentInput.value.trim();
      if (!content) return;

      sendCommentBtn.setAttribute("disabled", "true");
      try {
        const res = await fetch("/api/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pointId: point.id, content }),
        });

        if (res.ok) {
          commentInput.value = "";
          fetchComments();
        } else {
          alert(t.loginReq);
        }
      } catch (err) {
        alert(t.loginReq);
      } finally {
        sendCommentBtn.removeAttribute("disabled");
      }
    };

    if (sendCommentBtn) {
      sendCommentBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        postComment();
      };
    }
    if (commentInput) {
      commentInput.onclick = (e) => e.stopPropagation();
      commentInput.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") postComment();
      };
    }

    const lightBoxTriggers = container.querySelectorAll(".map-lightbox-trigger");
    lightBoxTriggers.forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        const target = e.target as HTMLElement;
        const imgsJson = target.getAttribute("data-images") || "[]";
        const idx = parseInt(target.getAttribute("data-index") || "0");
        try {
          const imgsArray = JSON.parse(imgsJson);
          window.dispatchEvent(
            new CustomEvent("open-map-lightbox", {
              detail: { images: imgsArray, index: idx },
            })
          );
        } catch (err) {}
      });
    });

    if (imagesList.length > 1) {
      let currentIndex = 0;
      const slides = container.querySelectorAll(
        `.carousel-slide-${point.id}`
      ) as NodeListOf<HTMLImageElement>;
      const dots = container.querySelectorAll(
        `.carousel-dot-${point.id}`
      ) as NodeListOf<HTMLDivElement>;
      const btnPrev = container.querySelector(
        `.carousel-prev-${point.id}`
      ) as HTMLButtonElement;
      const btnNext = container.querySelector(
        `.carousel-next-${point.id}`
      ) as HTMLButtonElement;

      const showSlide = (index: number) => {
        slides.forEach((s, i) => (s.style.display = i === index ? "block" : "none"));
        dots.forEach(
          (d, i) =>
            (d.style.background =
              i === index ? "#ffffff" : "rgba(255,255,255,0.4)")
        );
      };

      if (btnPrev)
        btnPrev.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          currentIndex = currentIndex > 0 ? currentIndex - 1 : imagesList.length - 1;
          showSlide(currentIndex);
        };

      if (btnNext)
        btnNext.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          currentIndex = currentIndex < imagesList.length - 1 ? currentIndex + 1 : 0;
          showSlide(currentIndex);
        };

      dots.forEach((dot) => {
        dot.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const target = e.target as HTMLElement;
          currentIndex = parseInt(target.getAttribute("data-index") || "0");
          showSlide(currentIndex);
        };
      });
    }

    const shareBtn = container.querySelector(".native-share-btn") as HTMLButtonElement;
    if (shareBtn) {
      shareBtn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        fetch(`/api/points/${point.id}/click`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "SHARE" }),
        }).catch(console.error);

        const shareMessage = `${t.waText}\n${displayName}\n${shareUrl}`;

        if (navigator.share) {
          try {
            await navigator.share({
              title: displayName,
              text: `${t.waText} - ${displayName}`,
              url: shareUrl,
            });
            return;
          } catch (err: any) {
            if (err?.name === "AbortError") return;
          }
        }

        try {
          await navigator.clipboard.writeText(shareUrl);
          alert(t.copiedMsg);
        } catch {
          window.open(
            `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
            "_blank"
          );
        }
      };
    }

    const copyBtn = container.querySelector(".copy-link-btn") as HTMLButtonElement;
    if (copyBtn) {
      copyBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard.writeText(shareUrl);
        alert(t.copiedMsg);
      };
    }

    const reportBtn = container.querySelector(".report-btn") as HTMLButtonElement;
    if (reportBtn) {
      reportBtn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const reason = prompt(t.reportMsg);
        if (reason) {
          try {
            await fetch("/api/reports", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pointId: point.id, reason }),
            });
            alert(t.reportSuccess);
          } catch (err) {
            alert(t.reportSuccess);
          }
        }
      };
    }

    const btn = container.querySelector(".save-point-btn") as HTMLButtonElement;
    const countText = container.querySelector(".saved-count-text") as HTMLSpanElement;

    if (btn) {
      btn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const img = btn.querySelector("img");
        if (img) img.style.transform = "scale(0.8)";
        try {
          const res = await fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pointId: point.id }),
          });
          if (res.ok) {
            const data = await res.json();
            if (img) {
              img.src = data.saved
                ? "/icons/ui/save/active.png"
                : "/icons/ui/save/default.png";
              img.style.transform = "scale(1)";
            }
            if (data.saved) currentSavedCount += 1;
            else currentSavedCount -= 1;
            if (countText) countText.innerText = `${currentSavedCount} ${t.saves}`;
          } else {
            if (img) img.style.transform = "scale(1)";
            alert(t.loginReq);
          }
        } catch (err) {
          if (img) img.style.transform = "scale(1)";
        }
      };
    }

    const linkBtn = container.querySelector(".point-website-link") as HTMLAnchorElement;
    if (linkBtn) {
      linkBtn.onclick = () => {
        fetch(`/api/points/${point.id}/click`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "CLICK" }),
        }).catch(console.error);
      };
    }

    const addChaiBtn = container.querySelector(".add-chai-btn") as HTMLButtonElement;
    if (addChaiBtn) {
      addChaiBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.dispatchEvent(
          new CustomEvent("open-direct-add-form", {
            detail: {
              name: point.name,
              category: "chai",
              lat: point.latitude,
              lng: point.longitude,
              parentId: point.id,
            },
          })
        );
      };
    }

    const joinChaiFastBtn = container.querySelector(".join-chai-fast-btn") as HTMLButtonElement;
    const participantsCountText = container.querySelector(".participants-count-text") as HTMLSpanElement;

    if (joinChaiFastBtn) {
      joinChaiFastBtn.setAttribute("data-joined", "false");

      joinChaiFastBtn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const img = joinChaiFastBtn.querySelector("img");
        if (!img) return;

        const isCurrentlyJoined = joinChaiFastBtn.getAttribute("data-joined") === "true";

        if (!isCurrentlyJoined) {
          img.src = "/icons/ui/participants/active.png";
          joinChaiFastBtn.setAttribute("data-joined", "true");

          if (participantsCountText) {
            participantsCountText.innerText = (
              parseInt(participantsCountText.innerText || "0") + 1
            ).toString();
          }

          let lat = mapInstance.getCenter().lat;
          let lng = mapInstance.getCenter().lng;

          const userLocationMarker = markerElementsRef.current.find((m) =>
            m.el.innerHTML.includes("rgba(251, 191, 36, 0.25)")
          );
          if (userLocationMarker) {
            lng = userLocationMarker.lngLat[0];
            lat = userLocationMarker.lngLat[1];
          }

          try {
            const formData = new FormData();
            formData.append("name", point.name || "תמיכה ביוזמה");
            formData.append("description", "משתתף ביוזמה");
            formData.append("category", "chai_support");
            formData.append("latitude", String(lat));
            formData.append("longitude", String(lng));
            formData.append("parentId", String(point.id));

            fetch("/api/points", { method: "POST", body: formData })
              .then((res) => res.json())
              .then((data) => {
                if (data && data.id) {
                  joinChaiFastBtn.setAttribute("data-created-point-id", String(data.id));
                  window.dispatchEvent(new Event("points-updated"));
                }
              })
              .catch(() => {});
          } catch (error) {}
        } else {
          img.src = "/icons/ui/participants/default.png";
          joinChaiFastBtn.setAttribute("data-joined", "false");

          if (participantsCountText) {
            participantsCountText.innerText = Math.max(
              0,
              parseInt(participantsCountText.innerText || "0") - 1
            ).toString();
          }

          const createdPointId = joinChaiFastBtn.getAttribute("data-created-point-id");
          if (createdPointId) {
            fetch(`/api/points/${createdPointId}`, { method: "DELETE" })
              .then(() => {
                window.dispatchEvent(new Event("points-updated"));
              })
              .catch(() => {});
          }
        }
      };
    }

    return container;
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const urlParams = new URLSearchParams(window.location.search);
    const pointIdStr = urlParams.get("point");
    if (pointIdStr && !Number.isNaN(Number(pointIdStr))) {
      const parsedId = Number(pointIdStr);
      (window as any).__jseedSkipAutoCenter = true;
      if (parsedId !== lastHandledUrlPointIdRef.current) {
        pendingUrlPointIdRef.current = parsedId;
      }
    }
  }, [points, activeCategory]);

  useEffect(() => {
    if (!map) return;

    activePopupRef.current?.remove();
    activePopupRef.current = null;
    activeMarkersRef.current.forEach((m) => m.remove());
    activeMarkersRef.current = [];
    markersByPointIdRef.current = {};
    markerElementsRef.current = [];

    try {
      if (map.getLayer("chai-arcs-layer")) map.removeLayer("chai-arcs-layer");
      if (map.getLayer("chai-arcs-glow")) map.removeLayer("chai-arcs-glow");
      if (map.getSource("chai-arcs")) map.removeSource("chai-arcs");
    } catch (e) {}

    const filtered = points.filter((p) => {
      if (activeCategory === "chai") {
        if (p.category === "chai" || p.category === "chai_support") {
          if (searchQuery) {
            const cleanQuery = searchQuery.trim().toLowerCase();
            const cleanName = (p.name || "").trim().toLowerCase();

            if (cleanName === cleanQuery) return true;

            if (p.category === "chai_support" && p.parentId) {
              const parent = points.find((parentPoint) => parentPoint.id === p.parentId);
              if (parent && (parent.name || "").trim().toLowerCase() === cleanQuery) {
                return true;
              }
            }

            return (
              cleanName.includes(cleanQuery) ||
              (p.description || "").toLowerCase().includes(cleanQuery)
            );
          }
          return true;
        }
        return false;
      }
      return activeCategory ? p.category === activeCategory : true;
    });

    if (activeCategory === "chai") {
      const pointsMap = new Map<number, Point>();
      points.forEach((p) => pointsMap.set(p.id, p));

      const chaiGroups: Record<string, Point[]> = {};
      points.forEach((p) => {
        if (p.category === "chai" || p.category === "chai_support") {
          const nameKey = (p.name || "").trim().toLowerCase();
          if (nameKey) {
            if (!chaiGroups[nameKey]) chaiGroups[nameKey] = [];
            chaiGroups[nameKey].push(p);
          }
        }
      });

      const rootPointsMap = new Map<string, Point>();
      Object.entries(chaiGroups).forEach(([nameKey, group]) => {
        if (group.length > 0) {
          group.sort((a, b) => Number(a.id) - Number(b.id));
          rootPointsMap.set(nameKey, group[0]);
        }
      });

      const arcFeatures: any[] = [];

      points.forEach((child) => {
        if (child.category === "chai" || child.category === "chai_support") {
          let parent: Point | undefined = undefined;
          if (child.parentId) {
            parent = pointsMap.get(child.parentId);
          } else {
            const nameKey = (child.name || "").trim().toLowerCase();
            const root = rootPointsMap.get(nameKey);
            if (root && root.id !== child.id) {
              parent = root;
            }
          }
          if (
            parent &&
            (parent.latitude !== child.latitude ||
              parent.longitude !== child.longitude)
          ) {
            const coordinates = createArcLngLat(
              Number(parent.latitude),
              Number(parent.longitude),
              Number(child.latitude),
              Number(child.longitude)
            );
            if (coordinates.length > 0) {
              arcFeatures.push({
                type: "Feature",
                geometry: {
                  type: "LineString",
                  coordinates,
                },
                properties: {},
              });
            }
          }
        }
      });

      if (arcFeatures.length > 0) {
        try {
          map.addSource("chai-arcs", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: arcFeatures,
            },
          });

          map.addLayer({
            id: "chai-arcs-glow",
            type: "line",
            source: "chai-arcs",
            paint: {
              "line-color": "#fde047",
              "line-width": 2.5,
              "line-opacity": 0.2,
              "line-blur": 2,
            },
          });

          map.addLayer({
            id: "chai-arcs-layer",
            type: "line",
            source: "chai-arcs",
            layout: {
              "line-cap": "round",
              "line-join": "round",
            },
            paint: {
              "line-color": "#fbbf24",
              "line-width": 0.6,
              "line-opacity": 0.4,
            },
          });
        } catch (e) {}
      }
    }

    const groupedByLocation: Record<string, Record<string, Point[]>> = {};

    filtered.forEach((point) => {
      const lat = Number(point.latitude).toFixed(4);
      const lng = Number(point.longitude).toFixed(4);
      const locKey = `${lat},${lng}`;
      if (!groupedByLocation[locKey]) groupedByLocation[locKey] = {};
      if (!groupedByLocation[locKey][point.category])
        groupedByLocation[locKey][point.category] = [];
      groupedByLocation[locKey][point.category].push(point);
    });

    const markerUpdaters: Array<(zoom: number) => void> = [];

    Object.entries(groupedByLocation).forEach(([locKey, categoriesGroup]) => {
      const [centerLatStr, centerLngStr] = locKey.split(",");
      const centerLat = parseFloat(centerLatStr);
      const centerLng = parseFloat(centerLngStr);

      const categoriesList = Object.keys(categoriesGroup);
      const numCategories = categoriesList.length;

      categoriesList.forEach((category, index) => {
        const pointsInCat = categoriesGroup[category];
        const count = pointsInCat.length;

        let finalLat = centerLat;
        let finalLng = centerLng;

        if (numCategories > 1) {
          const angle = (index * 2 * Math.PI) / numCategories;
          const radius = 0.00015;
          finalLat += radius * Math.cos(angle);
          finalLng += radius * Math.sin(angle);
        }

        const checkIsAnyViewed = () =>
          pointsInCat.some(
            (p) =>
              viewedIds.map(Number).includes(Number(p.id)) ||
              globalClickedPoints.has(Number(p.id))
          );

        const el = document.createElement("div");
        updateGroupedIconElement(
          el,
          category,
          checkIsAnyViewed(),
          map.getZoom(),
          count
        );

        const popupContentWrapper = document.createElement("div");
        popupContentWrapper.className = "jseed-custom-modal jseed-modal-up";

        const tip = document.createElement("div");
        tip.className = "jseed-modal-tip";
        popupContentWrapper.appendChild(tip);

        const closeBtn = document.createElement("button");
        closeBtn.innerHTML = "✖";
        closeBtn.style.cssText = `position: absolute; top: 12px; ${lang === "he" ? "left" : "right"}: 12px; background: none; border: none; color: #9ca3af; font-size: 16px; cursor: pointer; z-index: 20; padding: 4px;`;
        closeBtn.onclick = (e) => {
          e.stopPropagation();
          activePopupRef.current?.remove();
        };
        popupContentWrapper.appendChild(closeBtn);

        const innerContent = document.createElement("div");
        innerContent.style.width = "100%";
        popupContentWrapper.appendChild(innerContent);

        const buildInnerContent = (preferredPointId?: number) => {
          innerContent.innerHTML = "";
          if (count === 1) {
            const singlePoint = pointsInCat[0];
            const isSaved = savedIds.includes(singlePoint.id);
            innerContent.appendChild(createPopupNode(singlePoint, isSaved, map));
          } else {
            const preferredIdx = preferredPointId
              ? pointsInCat.findIndex((p) => Number(p.id) === Number(preferredPointId))
              : -1;
            let currentIndex = preferredIdx >= 0 ? preferredIdx : 0;

            const renderCurrentPoint = () => {
              innerContent.innerHTML = "";
              const currentPoint = pointsInCat[currentIndex];
              const pId = Number(currentPoint.id);
              const isSaved = savedIds.includes(currentPoint.id);

              if (!globalClickedPoints.has(pId)) {
                persistViewedPoint(pId);
                if (!reportedViewsThisSession.has(pId)) {
                  fetch("/api/history", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ pointId: pId }),
                  })
                    .then((res) => {
                      if (res.ok) reportedViewsThisSession.add(pId);
                    })
                    .catch(console.error);
                }
              }

              const navBar = document.createElement("div");
              navBar.style.display = "flex";
              navBar.style.justifyContent = "space-between";
              navBar.style.alignItems = "center";
              navBar.style.backgroundColor = "rgba(251, 191, 36, 0.15)";
              navBar.style.border = "1px solid rgba(251, 191, 36, 0.4)";
              navBar.style.borderRadius = "12px";
              navBar.style.padding = "6px 10px";
              navBar.style.marginBottom = "10px";
              navBar.dir = lang === "he" ? "rtl" : "ltr";

              const createBtn = (html: string, onClick: () => void) => {
                const btn = document.createElement("button");
                btn.innerHTML = html;
                btn.style.background = "rgba(251, 191, 36, 0.2)";
                btn.style.border = "1px solid #fbbf24";
                btn.style.color = "#fbbf24";
                btn.style.borderRadius = "50%";
                btn.style.width = "26px";
                btn.style.height = "26px";
                btn.style.display = "flex";
                btn.style.alignItems = "center";
                btn.style.justifyContent = "center";
                btn.style.cursor = "pointer";
                btn.style.transition = "background 0.2s";
                btn.onmouseover = () =>
                  (btn.style.background = "rgba(251, 191, 36, 0.4)");
                btn.onmouseout = () =>
                  (btn.style.background = "rgba(251, 191, 36, 0.2)");
                btn.onclick = (e) => {
                  e.stopPropagation();
                  onClick();
                };
                return btn;
              };

              const prevBtn = createBtn(lang === "he" ? "❯" : "❮", () => {
                currentIndex = currentIndex > 0 ? currentIndex - 1 : count - 1;
                renderCurrentPoint();
              });
              const nextBtn = createBtn(lang === "he" ? "❮" : "❯", () => {
                currentIndex = currentIndex < count - 1 ? currentIndex + 1 : 0;
                renderCurrentPoint();
              });
              const label = document.createElement("span");
              label.innerText =
                lang === "he"
                  ? `נקודה ${currentIndex + 1} מתוך ${count}`
                  : `Point ${currentIndex + 1} of ${count}`;
              label.style.fontSize = "12px";
              label.style.fontWeight = "bold";
              label.style.color = "#fbbf24";

              navBar.appendChild(prevBtn);
              navBar.appendChild(label);
              navBar.appendChild(nextBtn);

              innerContent.appendChild(navBar);
              innerContent.appendChild(
                createPopupNode(currentPoint, isSaved, map)
              );
            };
            renderCurrentPoint();
          }
        };

        const popup = new maptilersdk.Popup({
          closeButton: false,
          closeOnClick: true,
          className: "headless-popup",
          maxWidth: "none",
        }).setDOMContent(popupContentWrapper);

        const marker = new maptilersdk.Marker({
          element: el,
          anchor: "bottom",
          pitchAlignment: "map",
        })
          .setLngLat([finalLng, finalLat])
          .addTo(map);

        markerElementsRef.current.push({ el, lngLat: [finalLng, finalLat] });

        const openModal = (preferredPointId?: number) => {
          activePopupRef.current?.remove();

          const pt = map.project([finalLng, finalLat]);
          const containerRect = map.getContainer().getBoundingClientRect();
          const mapWidth = containerRect.width;
          const mapHeight = containerRect.height;

          let direction = "up";
          if (pt.y < mapHeight * 0.55) direction = "down";
          if (pt.x > mapWidth * 0.65) direction = "left";
          else if (pt.x < mapWidth * 0.35) direction = "right";

          popupContentWrapper.className = `jseed-custom-modal jseed-modal-${direction}`;
          buildInnerContent(preferredPointId);

          const currentZoom = map.getZoom();
          if (count === 1) {
            const pId = Number(pointsInCat[0].id);
            if (!globalClickedPoints.has(pId)) {
              persistViewedPoint(pId);
              if (!reportedViewsThisSession.has(pId)) {
                fetch("/api/history", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ pointId: pId }),
                })
                  .then((res) => {
                    if (res.ok) reportedViewsThisSession.add(pId);
                  })
                  .catch(console.error);
              }
            }
          }

          updateGroupedIconElement(el, category, true, currentZoom, count);
          popup.setLngLat([finalLng, finalLat]).addTo(map);
          activePopupRef.current = popup;
        };

        el.addEventListener("click", (e) => {
          e.stopPropagation();
          openModal();
        });

        activeMarkersRef.current.push(marker);
        pointsInCat.forEach((p) => {
          markersByPointIdRef.current[p.id] = { marker, openModal };
        });

        markerUpdaters.push((zoom: number) => {
          updateGroupedIconElement(
            el,
            category,
            checkIsAnyViewed(),
            zoom,
            count
          );
        });
      });
    });

    const updateVisibility = () => {
      const mapCenter = map.getCenter();
      markerElementsRef.current.forEach(({ el, lngLat }) => {
        if (isBehindGlobe(mapCenter, lngLat)) {
          el.style.display = "none";
        } else {
          el.style.display = "block";
        }
      });
    };

    updateVisibility();
    map.on("render", updateVisibility);

    const targetId = pendingUrlPointIdRef.current;
    if (targetId != null) {
      const targetPoint = points.find((p) => Number(p.id) === targetId);
      const targetEntry = markersByPointIdRef.current[targetId];

      if (targetPoint && targetEntry) {
        pendingUrlPointIdRef.current = null;
        lastHandledUrlPointIdRef.current = targetId;
        (window as any).__jseedSkipAutoCenter = true;

        const targetLng = Number(targetPoint.longitude);
        const targetLat = Number(targetPoint.latitude);

        let opened = false;
        const openAfterMove = () => {
          if (opened) return;
          opened = true;
          updateVisibility();
          const latestEntry = markersByPointIdRef.current[targetId];
          if (latestEntry) {
            latestEntry.openModal(targetId);
          }
          window.history.replaceState({}, "", window.location.pathname);
        };

        map.stop();
        map.once("moveend", openAfterMove);
        map.flyTo({
          center: [targetLng, targetLat],
          zoom: 16,
          duration: 1500,
          essential: true,
        });

        window.setTimeout(openAfterMove, 1700);
      }
    }

    const handleZoomEnd = () => {
      const currentZoom = map.getZoom();
      markerUpdaters.forEach((updateFn) => updateFn(currentZoom));
    };

    map.on("zoomend", handleZoomEnd);
    return () => {
      map.off("zoomend", handleZoomEnd);
      map.off("render", updateVisibility);
    };
  }, [map, points, activeCategory, viewedIds, savedIds, lang, searchQuery]);

  return { createPopupNode };
}