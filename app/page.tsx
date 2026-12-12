"use client";

import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { PointCategory } from "@/src/types/point";
import Image from "next/image";
import { Search, X, ChevronDown, ChevronUp, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import MapLightbox from "@/src/components/MapLightbox";

const Map = dynamic(() => import("@/src/components/Map"), {
  ssr: false,
});

const t = {
  search: { he: "חפש לפי תיאור או מאפיינים (ולחץ Enter)...", en: "Search by description or features (press Enter)..." },
  cancel: { he: "ביטול", en: "Cancel" },
  addSeed: { he: "הוסף נקודה חדשה", en: "Add a new seed" },
  selectPoint: { he: "בחר נקודה על המפה", en: "Select a point on the map" },
  myProfile: { he: "הפרופיל שלי", en: "My Profile" },
  logIn: { he: "התחבר", en: "Log In" },
  community: { he: "קהילה", en: "Community" },
  spirit: { he: "רוח", en: "Spirit" },
  legacy: { he: "מורשת", en: "Legacy" },
  business: { he: "עסקים", en: "Business" },
  chai: { he: "יוזמות", en: "Initiatives" },
  addNewInitiative: { he: "הוסף יוזמה חדשה", en: "Add a new initiative" },
  allChai: { he: "כל היוזמות", en: "All Initiatives" },
  noInitiatives: { he: "אין יוזמות כרגע", en: "No initiatives yet" },
  generalInitiatives: { he: "יוזמות כלליות", en: "General Initiatives" },
  joinWithCode: { he: "הצטרפות לקהילה עם קוד", en: "Join community with code" },
  enterCodePlaceholder: { he: "הזן קוד גישה...", en: "Enter access code..." },
  joinBtn: { he: "הצטרף", en: "Join" },
  joining: { he: "מתחבר...", en: "Joining..." },
  joinedSuccess: { he: "הצטרפת בהצלחה לקהילה:", en: "Successfully joined community:" },
};

type InitiativeWithCount = {
  name: string;
  name_en?: string;
  count: number;
  communityId?: number | null;
};

type CommunityWithInitiatives = {
  id: number;
  name: string;
  name_en?: string | null;
  myRole: string | null;
  initiatives: { id: number; name: string; name_en?: string | null }[];
};

export default function Home() {
  const [lang, setLang] = useState<"en" | "he">("he");
  const [isLangOpen, setIsLangOpen] = useState(false);

  useEffect(() => {
    const savedLang = localStorage.getItem("jseed_lang") as "en" | "he";
    if (savedLang) setLang(savedLang);
  }, []);

  const changeLanguage = (newLang: "en" | "he") => {
    setLang(newLang);
    localStorage.setItem("jseed_lang", newLang);
    setIsLangOpen(false);
  };

  const [activeCategory, setActiveCategory] = useState<PointCategory | null>(null);
  const [isCompassMode, setCompassMode] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const router = useRouter();
  const { data: session, status } = useSession();
  const isLoggedIn = status === "authenticated";

  const [isChaiMenuOpen, setIsChaiMenuOpen] = useState(false);
  const [chaiInitiatives, setChaiInitiatives] = useState<InitiativeWithCount[]>([]);
  const [communities, setCommunities] = useState<CommunityWithInitiatives[]>([]);
  const [expandedCommunityId, setExpandedCommunityId] = useState<number | null>(null);

  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const fetchChaiInitiatives = async () => {
    try {
      const [pointsRes, commRes] = await Promise.all([
        fetch("/api/points", { cache: "no-store" }),
        fetch("/api/communities", { cache: "no-store" }),
      ]);

      const allData = await pointsRes.json();
      const commData = commRes.ok ? await commRes.json() : [];

      if (Array.isArray(commData)) {
        setCommunities(commData);
      }

      if (Array.isArray(allData)) {
        const data = allData.filter((p: any) => p.category === "chai" || p.category === "chai_support");

        const counts: Record<string, number> = {};
        const parentMap: Record<number, string> = {};
        const nameEnMap: Record<string, string> = {};
        const communityMap: Record<string, number | null> = {};

        data.forEach((p: any) => {
          if (p.category === "chai" && p.name) {
            const cleanName = p.name.trim();
            parentMap[p.id] = cleanName;
            if (p.name_en) nameEnMap[cleanName] = p.name_en.trim();
            if (p.communityId) communityMap[cleanName] = p.communityId;

            if (!counts[cleanName]) counts[cleanName] = 0;
            counts[cleanName] += 1;
          }
        });

        data.forEach((p: any) => {
          if (p.category === "chai_support") {
            const parentName = parentMap[p.parentId] || (p.name || "").trim();
            if (parentName) {
              if (!counts[parentName]) counts[parentName] = 0;
              counts[parentName] += 1;
            }
          }
        });

        const mappedInitiatives = Object.keys(counts).map((name) => ({
          name,
          name_en: nameEnMap[name] || name,
          count: counts[name],
          communityId: communityMap[name] || null,
        }));

        setChaiInitiatives(mappedInitiatives);
      }
    } catch (err) {
      console.error("Failed to fetch initiatives", err);
    }
  };

  const handleJoinCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoinLoading(true);
    setJoinError(null);

    try {
      const res = await fetch("/api/communities/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: inviteCode.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setJoinError(data.error || "שגיאה בקוד");
      } else {
        setIsJoinModalOpen(false);
        setInviteCode("");
        setToast(`${t.joinedSuccess[lang]} ${data.community?.name || ""}`);
        setTimeout(() => setToast(null), 3000);
        fetchChaiInitiatives();
      }
    } catch {
      setJoinError("שגיאת תקשורת");
    } finally {
      setJoinLoading(false);
    }
  };

  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadNotifications = async () => {
    if (!isLoggedIn) {
      setUnreadCount(0);
      return;
    }

    try {
      const res = await fetch("/api/notifications", {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.filter((n: any) => !n.isRead).length);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  };

  useEffect(() => {
    if (status !== "authenticated") {
      setUnreadCount(0);
      return;
    }

    fetchUnreadNotifications();

    const interval = setInterval(() => {
      fetchUnreadNotifications();
    }, 20000);

    return () => clearInterval(interval);
  }, [status]);

  const categories: { key: PointCategory; label: string }[] = [
    { key: "leaf", label: t.community[lang] },
    { key: "triangle", label: t.legacy[lang] },
    { key: "star", label: t.spirit[lang] },
    { key: "circle", label: t.business[lang] },
    { key: "chai", label: t.chai[lang] },
  ];

  const generalInitiatives = chaiInitiatives.filter((init) => !init.communityId);

  const getCountForName = (name: string) => {
    const found = chaiInitiatives.find((i) => i.name.trim() === name.trim());
    return found ? found.count : 1;
  };

  return (
    <main className="h-[100dvh] w-full bg-black text-white flex flex-col overflow-hidden fixed inset-0">

      {/* ================= HEADER ================= */}
      <div className="shrink-0 flex flex-col items-center pt-2 pb-1 gap-2 relative z-[9999]">

        <div className="absolute top-3 w-full flex justify-between items-center px-6 z-[9999] pointer-events-none" dir="ltr">

          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              className="flex items-center justify-center p-1 transition-all hover:scale-110 drop-shadow-lg"
              title={t.addSeed[lang]}
              onClick={() => {
                window.dispatchEvent(new CustomEvent("open-direct-add-form", {
                  detail: {
                    category: "leaf",
                  }
                }));
              }}
            >
              <img
                src="/icons/ui/seed/default.png"
                alt="Add Seed"
                className="w-8 h-8 object-contain"
              />
            </button>

            <button
              className="flex items-center justify-center p-1.5 transition-all hover:scale-110 drop-shadow-lg bg-yellow-500/10 border border-yellow-500/50 rounded-full text-yellow-400"
              title="חיפוש חכם"
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                if (isSearchOpen) {
                  setSearchInput("");
                  setSearchQuery("");
                }
              }}
            >
              <Search className="w-5 h-5 text-yellow-400" />
            </button>
          </div>

          <div className="flex items-center gap-4 pointer-events-auto">
            <button
              title={t.myProfile[lang]}
              onClick={() => {
                if (status === "loading") return;
                router.push("/my-points");
              }}
              className="relative hover:scale-110 transition-transform drop-shadow-lg flex items-center justify-center"
            >
              <img
                src={`/icons/ui/contact/${isLoggedIn ? "active" : "default"}.png`}
                className="w-8 h-8 object-contain"
                alt="Profile"
              />

              {isLoggedIn && unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border border-black shadow-lg">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <Image
          src="/icons/ui/logo/logo2.png"
          alt="JSeed"
          width={90}
          height={60}
          className="relative z-40"
        />

        {isSearchOpen && (
          <div className="w-11/12 max-w-md px-4 mt-1 transition-all animate-fadeIn relative z-[10000]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveCategory(null);
                setSearchQuery(searchInput.trim());
                if (document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
              }}
              className="relative flex items-center"
            >
              <input
                type="search"
                enterKeyHint="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (e.target.value === "") {
                    setSearchQuery("");
                  }
                }}
                placeholder={t.search[lang]}
                className="w-full bg-gray-900 border-2 border-yellow-500 text-white px-4 py-2 pl-10 pr-10 rounded-xl text-sm focus:outline-none shadow-[0_0_15px_rgba(251,191,36,0.3)] [&::-webkit-search-cancel-button]:hidden"
                dir={lang === "he" ? "rtl" : "ltr"}
                autoFocus
              />
              <button
                type="submit"
                className="absolute left-3 text-yellow-500 hover:scale-110 transition-transform"
                title="חפש"
              >
                <Search className="w-4 h-4" />
              </button>
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                  }}
                  className="absolute right-3 text-gray-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
        )}
      </div>

      {toast && (
        <div className="absolute top-[130px] left-1/2 -translate-x-1/2 bg-white text-black px-4 py-1.5 rounded-lg z-[99999] text-sm font-bold shadow-2xl pointer-events-none border border-yellow-500">
          {toast}
        </div>
      )}

  {/* ================= MAP ================= */}
      <div className="flex-1 min-h-0 w-full px-2 relative">
        <Map
          activeCategory={activeCategory}
          isCompassMode={isCompassMode}
          setCompassMode={setCompassMode}
          searchQuery={searchQuery}
          isLoggedIn={isLoggedIn}
          lang={lang}
        />
      </div>
      {/* ================= תפריט קטגוריות תחתון ================= */}
      <div className="shrink-0 w-full flex justify-evenly sm:justify-center items-end px-1 sm:px-0 sm:gap-8 pt-3 pb-5 sm:pb-3 relative z-[1000] bg-black safe-area-bottom">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.key;
          const isChai = cat.key === "chai";

          return (
            <div key={cat.key} className={`relative flex flex-col items-center shrink-0 ${isChai ? 'w-[70px] sm:w-[85px]' : 'w-[64px] sm:w-[76px]'}`}>

              {isChai && isChaiMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 w-full h-full z-[1100]"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsChaiMenuOpen(false);
                    }}
                  />

                  <div className="absolute bottom-[110%] -right-2 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 w-64 bg-gray-900 border-2 border-yellow-500 rounded-xl shadow-[0_0_20px_rgba(251,191,36,0.3)] z-[1200] flex flex-col overflow-hidden max-h-80" dir={lang === "he" ? "rtl" : "ltr"}>
                    <button
                      onClick={() => {
                        setActiveCategory("chai");
                        setCompassMode(true);
                        setIsChaiMenuOpen(false);
                        setToast(t.selectPoint[lang]);
                        setTimeout(() => setToast(null), 2000);
                      }}
                      className={`p-3 text-sm font-bold text-yellow-500 border-b border-gray-700 hover:bg-gray-800 transition text-${lang === "he" ? "right" : "left"}`}
                    >
                      ➕ {t.addNewInitiative[lang]}
                    </button>

                    <button
                      onClick={() => {
                        setActiveCategory("chai");
                        setSearchInput("");
                        setSearchQuery("");
                        setIsChaiMenuOpen(false);
                      }}
                      className={`p-3 text-sm font-bold text-white border-b border-gray-700 hover:bg-gray-800 transition flex justify-between items-center text-${lang === "he" ? "right" : "left"}`}
                    >
                      <span>{t.allChai[lang]}</span>
                      {!searchQuery && isActive && <span className="text-yellow-500 text-xs">✓</span>}
                    </button>

                    <div className="overflow-y-auto custom-scrollbar flex-1">
                      {communities.map((comm) => {
                        const isExpanded = expandedCommunityId === comm.id;
                        return (
                          <div key={comm.id} className="border-b border-gray-800">
                            <button
                              type="button"
                              onClick={() => setExpandedCommunityId(isExpanded ? null : comm.id)}
                              className="w-full p-3 text-sm font-bold text-yellow-300 bg-gray-800/40 hover:bg-gray-800 transition flex justify-between items-center gap-2"
                            >
                              <span className="truncate">
                                {lang === "he" ? comm.name : (comm.name_en || comm.name)}
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded-full">
                                  {comm.initiatives.length}
                                </span>
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="bg-black/40">
                                {comm.initiatives.length === 0 ? (
                                  <div className="px-5 py-2.5 text-xs text-gray-500">
                                    {t.noInitiatives[lang]}
                                  </div>
                                ) : (
                                  comm.initiatives.map((init) => (
                                    <button
                                      key={init.id}
                                      onClick={() => {
                                        setActiveCategory("chai");
                                        setSearchInput(init.name);
                                        setSearchQuery(init.name);
                                        setIsChaiMenuOpen(false);
                                      }}
                                      className={`w-full px-5 py-2.5 text-xs text-gray-300 hover:text-white hover:bg-gray-800/80 border-t border-gray-800/50 transition flex justify-between items-center text-${lang === "he" ? "right" : "left"}`}
                                    >
                                      <span className="truncate">
                                        {lang === "he" ? init.name : (init.name_en || init.name)}
                                      </span>
                                      <span className="flex items-center gap-1 shrink-0">
                                        <span className="text-[10px] font-bold text-gray-300 bg-gray-800 px-1.5 py-0.5 rounded-full">
                                          {getCountForName(init.name)}
                                        </span>
                                        {searchQuery === init.name && <span className="text-yellow-500 text-xs">✓</span>}
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {generalInitiatives.length > 0 && (
                        <div>
                          {communities.length > 0 && (
                            <div className="px-3 py-1.5 text-[11px] font-bold text-gray-500 bg-black/30">
                              {t.generalInitiatives[lang]}
                            </div>
                          )}
                          {generalInitiatives.map((init, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setActiveCategory("chai");
                                setSearchInput(init.name);
                                setSearchQuery(init.name);
                                setIsChaiMenuOpen(false);
                              }}
                              className={`w-full p-3 text-sm text-gray-300 hover:text-white hover:bg-gray-800 border-b border-gray-800/50 transition flex justify-between items-center text-${lang === "he" ? "right" : "left"}`}
                            >
                              <div className="flex items-center gap-2 overflow-hidden w-full">
                                <span className="truncate">
                                  {lang === "he" ? init.name : (init.name_en || init.name)}
                                </span>
                                <span className="text-[10px] font-bold text-gray-300 bg-gray-800 px-2 py-0.5 rounded-full shrink-0">
                                  {init.count}
                                </span>
                              </div>
                              {searchQuery === init.name && <span className="text-yellow-500 text-xs mx-2 shrink-0">✓</span>}
                            </button>
                          ))}
                        </div>
                      )}

                      {communities.length === 0 && generalInitiatives.length === 0 && (
                        <div className="p-4 text-xs text-gray-400 text-center bg-gray-800/30">
                          {t.noInitiatives[lang]}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        setIsChaiMenuOpen(false);
                        setJoinError(null);
                        setIsJoinModalOpen(true);
                      }}
                      className="p-2.5 text-xs font-bold text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20 border-t border-yellow-500/30 transition flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {t.joinWithCode[lang]}
                    </button>
                  </div>
                </>
              )}

              <button
                onClick={() => {
                  if (isChai) {
                    if (isActive) {
                      setActiveCategory(null);
                      setSearchInput("");
                      setSearchQuery("");
                      setIsChaiMenuOpen(false);
                    } else {
                      fetchChaiInitiatives();
                      setActiveCategory("chai");
                      setIsChaiMenuOpen(true);
                    }
                  } else {
                    setActiveCategory(isActive ? null : cat.key);
                    setIsChaiMenuOpen(false);
                  }
                }}
                className="flex flex-col items-center justify-end w-full relative z-[1300] group"
              >
                <div className="h-12 sm:h-14 flex items-end justify-center w-full relative">
                  <img
                    src={`/icons/categories/${cat.key}/${isActive ? "active" : "default"}.png`}
                    className={`shrink-0 object-contain transition-transform origin-bottom ${isChai
                      ? `absolute z-0 w-14 h-12 sm:w-16 sm:h-14 bottom-[-14px] sm:bottom-[-16px] scale-[1.3] sm:scale-[1.4] group-hover:scale-[1.4] sm:group-hover:scale-[1.5] ${lang === "he" ? "-translate-x-1" : "translate-x-1"}`
                      : "relative z-10 w-10 h-10 sm:w-12 sm:h-12 group-hover:scale-105"
                      }`}
                    alt={cat.label}
                  />
                </div>

                <span
                  className="text-[10px] sm:text-xs mt-1 text-center leading-tight break-words w-full relative z-10 text-yellow-500"
                  style={isChai ? { textShadow: "0px 1px 4px rgba(0,0,0,0.9), 0px 0px 2px rgba(0,0,0,1)" } : {}}
                >
                  {cat.label}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* ================= מודאל הצטרפות לקהילה עם קוד ================= */}
      {isJoinModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[99999] flex items-center justify-center p-4" dir={lang === "he" ? "rtl" : "ltr"}>
          <div className="bg-gray-900 border border-yellow-500/50 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-yellow-400 flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                {t.joinWithCode[lang]}
              </h3>
              <button onClick={() => setIsJoinModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleJoinCommunity} className="space-y-3">
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder={t.enterCodePlaceholder[lang]}
                className="w-full bg-black border border-gray-700 focus:border-yellow-500 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
                autoFocus
              />
              {joinError && <p className="text-xs text-red-400 font-bold">{joinError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsJoinModalOpen(false)}
                  className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2.5 rounded-xl text-sm font-bold transition"
                >
                  {t.cancel[lang]}
                </button>
                <button
                  type="submit"
                  disabled={joinLoading}
                  className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-50"
                >
                  {joinLoading ? t.joining[lang] : t.joinBtn[lang]}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <MapLightbox />
    </main>
  );
}