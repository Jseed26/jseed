"use client";

import { useEffect, useRef, useState } from "react";

type IconConfig =
    | { default: string; active?: string }
    | null;

// כל הנתיבים מבוססים על התיקיות שכבר קיימות אצלך ב-public/icons/ui/
// אייקונים שעדיין אין להם PNG מוגדרים כ-null ומציגים מיד SVG נקי ללא 404
export const ICON_PATHS: Record<string, IconConfig> = {
    saves: {
        default: "/icons/ui/save/default.png",
        active: "/icons/ui/save/active.png",
    },
    comments: {
        default: "/icons/ui/comments/default.png",
        active: "/icons/ui/comments/active.png",
    },
    location: {
        default: "/icons/ui/location/default.png",
        active: "/icons/ui/location/active.png",
    },
    map: {
        default: "/icons/ui/location/default.png",
        active: "/icons/ui/location/active.png",
    },
    participants: {
        default: "/icons/ui/participants/default.png",
        active: "/icons/ui/participants/active.png",
    },
    seed: {
        default: "/icons/ui/seed/default.png",
        active: "/icons/ui/seed/active.png",
    },
    views: null,
    shares: {
        default: "/icons/ui/shares/default.png",
    },
    website: {
        default: "/icons/ui/website/default.png",
    }, 
    analytics: null,
    excel: null,
    admin: null,
    notifications: null,
    settings: null,
    edit: null,
    delete: null,
    report: null,
    users: null,
};

export type AppIconName =
    | "views"
    | "saves"
    | "shares"
    | "website"
    | "participants"
    | "seed"
    | "comments"
    | "location"
    | "map"
    | "analytics"
    | "excel"
    | "admin"
    | "notifications"
    | "settings"
    | "edit"
    | "delete"
    | "report"
    | "users";

function FallbackSvg({
    name,
    size,
    className,
}: {
    name: AppIconName;
    size: number;
    className: string;
}) {
    const common = {
        width: size,
        height: size,
        style: { width: size, height: size, minWidth: size, minHeight: size },
        className,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
    };

    switch (name) {
        case "views":
            return (
                <svg {...common}>
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case "saves":
            return (
                <svg {...common}>
                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" />
                </svg>
            );
        case "shares":
            return (
                <svg {...common}>
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
            );
        case "website":
            return (
                <svg {...common}>
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
            );
        case "participants":
        case "users":
            return (
                <svg {...common}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "seed":
            return (
                <svg {...common}>
                    <path d="M7 20h10" />
                    <path d="M10 20c5.5-2.5.8-6.4 3-10" />
                    <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8Z" />
                    <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />
                </svg>
            );
        case "comments":
            return (
                <svg {...common}>
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
            );
        case "excel":
            return (
                <svg {...common}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="16" y2="17" />
                </svg>
            );
        case "analytics":
            return (
                <svg {...common}>
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
            );
        case "admin":
            return (
                <svg {...common}>
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                </svg>
            );
        case "notifications":
            return (
                <svg {...common}>
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
            );
        case "settings":
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
            );
        case "edit":
            return (
                <svg {...common}>
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z" />
                </svg>
            );
        case "report":
            return (
                <svg {...common}>
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                    <line x1="4" y1="22" x2="4" y2="15" />
                </svg>
            );
        case "location":
        case "map":
            return (
                <svg {...common}>
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                    <circle cx="12" cy="10" r="3" />
                </svg>
            );
        case "delete":
            return (
                <svg {...common}>
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
            );
        default:
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                </svg>
            );
    }
}

type AppIconProps = {
    name: AppIconName;
    size?: number;
    className?: string;
    alt?: string;
    active?: boolean;
};

export default function AppIcon({
    name,
    size = 16,
    className = "",
    alt = "",
    active = false,
}: AppIconProps) {
    const config = ICON_PATHS[name];
    const initialSrc = config ? (active && config.active ? config.active : config.default) : null;

    const [src, setSrc] = useState<string | null>(initialSrc);
    const imgRef = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
        setSrc(initialSrc);
    }, [initialSrc]);

    // תופס גם תמונות שנכשלו בטעינה לפני ה-hydration
    useEffect(() => {
        const el = imgRef.current;
        if (el && el.complete && el.naturalWidth === 0) {
            handleError();
        }
    });

    function handleError() {
        if (config && src === config.active && config.default !== config.active) {
            setSrc(config.default);
        } else {
            setSrc(null);
        }
    }

    if (!src) {
        return (
            <FallbackSvg
                name={name}
                size={size}
                className={`inline-block shrink-0 ${className}`}
            />
        );
    }

    return (
        <img
            ref={imgRef}
            src={src}
            alt={alt || name}
            width={size}
            height={size}
            style={{ width: size, height: size }}
            className={`inline-block object-contain shrink-0 ${className}`}
            onError={handleError}
        />
    );
}