import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import AdminCommunitiesSection from "@/src/components/AdminCommunitiesSection";
import AppIcon from "@/src/components/AppIcon";
import {
    CommunityCodesCard,
    CommunityManagerInsights,
    AdminExcelExportButton,
} from "@/src/components/CommunityManagerExtras";

export const dynamic = "force-dynamic";

function getFlagEmoji(countryCode: string | null) {
    if (!countryCode) return "-";
    const codePoints = countryCode
        .toUpperCase()
        .split("")
        .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
}

const CATEGORY_META: Record<string, { label: string; subLabel: string; icon: string; color: string }> = {
    leaf: { label: "קהילה", subLabel: "עלה", icon: "/icons/categories/leaf/active.png", color: "#fbbf24" },
    star: { label: "רוח", subLabel: "מגן דוד", icon: "/icons/categories/star/active.png", color: "#f59e0b" },
    triangle: { label: "מורשת", subLabel: "פירמידה", icon: "/icons/categories/triangle/active.png", color: "#d97706" },
    circle: { label: "עסקים", subLabel: "מטבע", icon: "/icons/categories/circle/active.png", color: "#fde047" },
    chai: { label: "יוזמות", subLabel: "חי", icon: "/icons/categories/chai/active.png", color: "#b45309" },
    chai_support: {
        label: "תמיכה ביוזמה",
        subLabel: "השתתפות",
        icon: "/icons/categories/chai_support/default.png",
        color: "#fbbf24",
    },
};

const CATEGORY_KEYS = ["leaf", "star", "triangle", "circle", "chai"];

function computeCategoryStats(pointsList: any[], startDate: Date, endDate: Date) {
    let totalViews = 0;
    let totalSaves = 0;
    let totalClicks = 0;
    let pointsInRangeCount = 0;

    const map: Record<string, any> = {};
    CATEGORY_KEYS.forEach((k) => {
        map[k] = {
            key: k,
            pointsCount: 0,
            views: 0,
            saves: 0,
            clicks: 0,
            totalInteractions: 0,
            uniqueUsersSet: new Set<string>(),
        };
    });

    pointsList.forEach((p) => {
        const cat = map[p.category] ? p.category : "leaf";
        const vCount = p.viewedBy.length;
        const sCount = p.savedBy.length;
        const cCount = p.linkClicks || 0;

        totalViews += vCount;
        totalSaves += sCount;
        totalClicks += cCount;

        if (p.createdAt >= startDate && p.createdAt < endDate) {
            map[cat].pointsCount += 1;
            pointsInRangeCount += 1;
        }

        map[cat].views += vCount;
        map[cat].saves += sCount;
        map[cat].clicks += cCount;
        map[cat].totalInteractions += vCount + sCount + cCount;

        if (p.userId) map[cat].uniqueUsersSet.add(p.userId);
        p.viewedBy.forEach((v: any) => map[cat].uniqueUsersSet.add(v.userId));
        p.savedBy.forEach((s: any) => map[cat].uniqueUsersSet.add(s.userId));
    });

    const grandTotalInteractions = totalViews + totalSaves + totalClicks;

    const stats = CATEGORY_KEYS.map((k) => {
        const item = map[k];
        const percentage =
            grandTotalInteractions > 0
                ? Math.round((item.totalInteractions / grandTotalInteractions) * 100)
                : pointsInRangeCount > 0
                    ? Math.round((item.pointsCount / pointsInRangeCount) * 100)
                    : 0;

        return {
            ...item,
            meta: CATEGORY_META[k],
            uniqueUsers: item.uniqueUsersSet.size,
            percentage,
        };
    });

    return { stats, totalViews, totalSaves, totalClicks, grandTotalInteractions };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getWorldRegionLabel(lat: number, lng: number, sampleAddress?: string | null) {
    if (lat >= 29.4 && lat <= 33.4 && lng >= 34.2 && lng <= 35.9) return "ישראל";
    if (lat >= 38.5 && lat <= 43.0 && lng >= -76.5 && lng <= -70.0) return "ארה״ב · חוף מזרחי";
    if (lat >= 24.5 && lat <= 31.0 && lng >= -87.5 && lng <= -79.5) return "ארה״ב · פלורידה";
    if (lat >= 32.0 && lat <= 42.0 && lng >= -124.5 && lng <= -114.0) return "ארה״ב · חוף מערבי";
    if (lat >= 25.0 && lat <= 49.0 && lng >= -125.0 && lng <= -66.5) return "ארה״ב";
    if (lat >= 42.0 && lat <= 70.0 && lng >= -141.0 && lng <= -52.0) return "קנדה";
    if (lat >= 49.8 && lat <= 59.0 && lng >= -8.5 && lng <= 2.0) return "בריטניה";
    if (lat >= 42.0 && lat <= 51.2 && lng >= -5.0 && lng <= 8.5) return "צרפת";
    if (lat >= 47.2 && lat <= 55.1 && lng >= 5.8 && lng <= 15.1) return "גרמניה";
    if (lat >= 36.0 && lat <= 43.8 && lng >= -9.5 && lng <= 3.5) return "ספרד ופורטוגל";
    if (lat >= 36.5 && lat <= 47.1 && lng >= 6.6 && lng <= 18.6) return "איטליה";
    if (lat >= 44.0 && lat <= 54.0 && lng >= 15.0 && lng <= 40.0) return "מזרח אירופה";
    if (lat >= 35.0 && lat <= 71.0 && lng >= -10.0 && lng <= 40.0) return "אירופה";
    if (lat >= -55.0 && lat <= -21.5 && lng >= -73.5 && lng <= -53.0) return "ארגנטינה";
    if (lat >= -34.0 && lat <= 5.5 && lng >= -74.0 && lng <= -34.5) return "ברזיל";
    if (lat >= -56.0 && lat <= 13.0 && lng >= -82.0 && lng <= -34.0) return "דרום אמריקה";
    if (lat >= 14.5 && lat <= 32.8 && lng >= -118.5 && lng <= -86.5) return "מקסיקו";
    if (lat >= -35.0 && lat <= -22.0 && lng >= 16.0 && lng <= 33.0) return "דרום אפריקה";
    if (lat >= -44.0 && lat <= -10.0 && lng >= 112.0 && lng <= 154.0) return "אוסטרליה";
    if (lat >= 5.0 && lat <= 55.0 && lng >= 60.0 && lng <= 146.0) return "אסיה";

    if (sampleAddress) {
        const parts = sampleAddress
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        if (parts.length > 0) return parts[parts.length - 1];
    }
    return "אזור נוסף";
}

function getWorldCountryName(lat: number, lng: number, sampleAddress?: string | null) {
    if (lat >= 29.4 && lat <= 33.4 && lng >= 34.2 && lng <= 35.9) return "ישראל";
    if (lat >= 24.5 && lat <= 49.0 && lng >= -125.0 && lng <= -66.5) return "ארה״ב";
    if (lat >= 42.0 && lat <= 70.0 && lng >= -141.0 && lng <= -52.0) return "קנדה";
    if (lat >= 49.8 && lat <= 59.0 && lng >= -8.5 && lng <= 2.0) return "בריטניה";
    if (lat >= 42.0 && lat <= 51.2 && lng >= -5.0 && lng <= 8.5) return "צרפת";
    if (lat >= 47.2 && lat <= 55.1 && lng >= 5.8 && lng <= 15.1) return "גרמניה";
    if (lat >= 36.0 && lat <= 43.8 && lng >= -9.5 && lng <= 3.5) return "ספרד ופורטוגל";
    if (lat >= 36.5 && lat <= 47.1 && lng >= 6.6 && lng <= 18.6) return "איטליה";
    if (lat >= -55.0 && lat <= -21.5 && lng >= -73.5 && lng <= -53.0) return "ארגנטינה";
    if (lat >= -34.0 && lat <= 5.5 && lng >= -74.0 && lng <= -34.5) return "ברזיל";
    if (lat >= 14.5 && lat <= 32.8 && lng >= -118.5 && lng <= -86.5) return "מקסיקו";
    if (lat >= -35.0 && lat <= -22.0 && lng >= 16.0 && lng <= 33.0) return "דרום אפריקה";
    if (lat >= -44.0 && lat <= -10.0 && lng >= 112.0 && lng <= 154.0) return "אוסטרליה";

    if (sampleAddress) {
        const parts = sampleAddress
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        if (parts.length > 0) return parts[parts.length - 1];
    }
    return getWorldRegionLabel(lat, lng, sampleAddress);
}


export default async function AdminDashboard({
    searchParams,
}: {
    searchParams: Promise<{
        q?: string;
        userQ?: string;
        userScope?: string;
        sort?: string;
        cat?: string;
        comm?: string;
        rangeType?: string;
        offset?: string;
        showUser?: string;
        inspectPoint?: string;
        communityId?: string;
    }>;
}) {
    const session = await auth();

    if (!session?.user?.id) {
        redirect("/api/auth/signin");
    }

    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, isAdmin: true, name: true, email: true },
    });

    const isSystemAdmin = Boolean(user?.isAdmin);

    const managedMemberships = await prisma.communityMember.findMany({
        where: { userId: session.user.id, role: "ADMIN" },
        include: {
            community: {
                include: {
                    inviteCodes: { where: { isActive: true }, orderBy: { id: "asc" } },
                    _count: { select: { members: true, points: true } },
                },
            },
        },
        orderBy: { communityId: "asc" },
    });

    if (!isSystemAdmin && managedMemberships.length === 0) {
        redirect("/");
    }

    const allCommunitiesForSwitcher = isSystemAdmin
        ? await prisma.community.findMany({
              include: {
                  inviteCodes: { where: { isActive: true }, orderBy: { id: "asc" } },
                  _count: { select: { members: true, points: true } },
              },
              orderBy: { id: "asc" },
          })
        : managedMemberships.map((m) => m.community);

    const resolvedSearchParams = await searchParams;
    const requestedCommunityId = resolvedSearchParams?.communityId
        ? Number(resolvedSearchParams.communityId)
        : null;

    let activeCommunity = null as (typeof allCommunitiesForSwitcher)[number] | null;
    if (isSystemAdmin) {
        if (requestedCommunityId) {
            activeCommunity =
                allCommunitiesForSwitcher.find((c) => c.id === requestedCommunityId) || null;
        }
    } else {
        activeCommunity =
            allCommunitiesForSwitcher.find((c) => c.id === requestedCommunityId) ||
            allCommunitiesForSwitcher[0] ||
            null;
    }

    const isCommunityMode = Boolean(activeCommunity);

    const searchQuery = resolvedSearchParams?.q?.trim() || "";
    const userSearchQuery = resolvedSearchParams?.userQ?.trim() || "";
    const userScope = resolvedSearchParams?.userScope || "period";
    const sortMode = resolvedSearchParams?.sort || "";
    const filterCat = resolvedSearchParams?.cat || "";
    const filterComm = resolvedSearchParams?.comm || "";
    const showUserId = resolvedSearchParams?.showUser || "";
    const inspectPointId = resolvedSearchParams?.inspectPoint
        ? Number(resolvedSearchParams.inspectPoint)
        : null;

    const rangeType = resolvedSearchParams?.rangeType || "week";
    const offset = parseInt(resolvedSearchParams?.offset || "0", 10) || 0;

    let periodDays = 7;
    let labelHe = "שבוע";
    if (rangeType === "month") {
        periodDays = 30;
        labelHe = "חודש";
    } else if (rangeType === "year") {
        periodDays = 365;
        labelHe = "שנה";
    }

    const endDate = new Date(Date.now() - offset * periodDays * 24 * 60 * 60 * 1000);
    const startDate = new Date(endDate.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const userDateFilter = { updatedAt: { gte: startDate, lt: endDate } };
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    const buildUrl = (overrides: Record<string, string | number | null | undefined> = {}, hash = "") => {
        const params = new URLSearchParams();
        const merged: Record<string, string> = {
            rangeType,
            offset: String(offset),
            cat: filterCat,
            comm: filterComm,
            sort: sortMode,
            q: searchQuery,
            userQ: userSearchQuery,
            userScope,
            showUser: showUserId,
            inspectPoint: inspectPointId ? String(inspectPointId) : "",
            communityId: activeCommunity ? String(activeCommunity.id) : "",
        };

        Object.entries(overrides).forEach(([k, v]) => {
            if (v === null || v === undefined || v === "") {
                delete merged[k];
            } else {
                merged[k] = String(v);
            }
        });

        Object.entries(merged).forEach(([k, v]) => {
            if (v !== "") params.set(k, v);
        });

        const qs = params.toString();
        return `/admin${qs ? `?${qs}` : ""}${hash}`;
    };

    // ================= חברי הקהילה =================
    const communityMemberRows = activeCommunity
        ? await prisma.communityMember.findMany({
              where: { communityId: activeCommunity.id },
              select: { userId: true, role: true },
          })
        : [];
    const communityMemberIds = communityMemberRows.map((m) => m.userId);

    // ================= מודאל פרטי משתמש =================
    let modalUser = null;
    if (showUserId) {
        const canViewUser =
            isSystemAdmin || (isCommunityMode && communityMemberIds.includes(showUserId));
        if (canViewUser) {
            modalUser = await prisma.user.findUnique({
                where: { id: showUserId },
                include: {
                    points: {
                        where: isCommunityMode && activeCommunity ? { communityId: activeCommunity.id } : undefined,
                        include: {
                            analytics: true,
                            _count: { select: { viewedBy: true, savedBy: true } },
                        },
                        orderBy: { createdAt: "desc" },
                    },
                    savedPoints: {
                        include: {
                            point: { select: { id: true, name: true, category: true } },
                        },
                        orderBy: { savedAt: "desc" },
                        take: 10,
                    },
                    comments: {
                        include: {
                            point: { select: { id: true, name: true } },
                        },
                        orderBy: { createdAt: "desc" },
                        take: 10,
                    },
                    _count: {
                        select: {
                            points: true,
                            savedPoints: true,
                            viewedPoints: true,
                            comments: true,
                        },
                    },
                },
            });
        }
    }

    // ================= מדדי ליבה עולמיים (Global) =================
    const totalAllTimeUsers = await prisma.user.count();
    const totalUsersGlobal = await prisma.user.count({ where: userDateFilter });
    const totalVisitorsGlobal = await prisma.visitor.count({ where: userDateFilter });
    const totalSessionsGlobal = totalUsersGlobal + totalVisitorsGlobal;

    const totalUserTimeGlobal = (await prisma.user.aggregate({ _sum: { timeSpentMins: true } }))._sum.timeSpentMins || 0;
    const totalVisitorTimeGlobal =
        (await prisma.visitor.aggregate({ _sum: { timeSpentMins: true } }))._sum.timeSpentMins || 0;
    const avgSessionMinsGlobal =
        totalSessionsGlobal > 0
            ? ((totalUserTimeGlobal + totalVisitorTimeGlobal) / totalSessionsGlobal).toFixed(1)
            : "0.0";

    const pwaGlobal =
        (await prisma.user.count({ where: { platform: "PWA", ...userDateFilter } })) +
        (await prisma.visitor.count({ where: { platform: "PWA", ...userDateFilter } }));
    const webGlobal =
        (await prisma.user.count({ where: { platform: "WEB", ...userDateFilter } })) +
        (await prisma.visitor.count({ where: { platform: "WEB", ...userDateFilter } }));

    const onlineUsersGlobal = await prisma.user.count({ where: { updatedAt: { gte: fiveMinutesAgo } } });
    const onlineVisitorsGlobal = await prisma.visitor.count({ where: { updatedAt: { gte: fiveMinutesAgo } } });
    const totalOnlineGlobal = onlineUsersGlobal + onlineVisitorsGlobal;

    // ================= מדדי ליבה לקהילה (Community) =================
    const commUserBaseWhere = { id: { in: communityMemberIds } };
    const totalAllTimeCommunityUsers = isCommunityMode
        ? await prisma.user.count({ where: commUserBaseWhere })
        : 0;
    const totalSessionsCommunity = isCommunityMode
        ? await prisma.user.count({ where: { ...commUserBaseWhere, ...userDateFilter } })
        : 0;
    const totalTimeCommunity = isCommunityMode
        ? (
              await prisma.user.aggregate({
                  where: commUserBaseWhere,
                  _sum: { timeSpentMins: true },
              })
          )._sum.timeSpentMins || 0
        : 0;
    const avgSessionMinsCommunity =
        totalSessionsCommunity > 0 ? (totalTimeCommunity / totalSessionsCommunity).toFixed(1) : "0.0";
    const pwaCommunity = isCommunityMode
        ? await prisma.user.count({ where: { ...commUserBaseWhere, platform: "PWA", ...userDateFilter } })
        : 0;
    const webCommunity = isCommunityMode
        ? await prisma.user.count({ where: { ...commUserBaseWhere, platform: "WEB", ...userDateFilter } })
        : 0;
    const onlineCommunity = isCommunityMode
        ? await prisma.user.count({ where: { ...commUserBaseWhere, updatedAt: { gte: fiveMinutesAgo } } })
        : 0;

    // ================= שליפת כל הגרעינים והעשרתם =================
    const allPointsWithStats = await prisma.point.findMany({
        include: {
            user: { select: { id: true, name: true, email: true } },
            community: { select: { id: true, name: true, name_en: true } },
            analytics: true,
            _count: { select: { viewedBy: true, savedBy: true } },
            viewedBy: {
                where: { viewedAt: { gte: startDate, lt: endDate } },
                select: { userId: true, viewedAt: true },
            },
            savedBy: {
                where: { savedAt: { gte: startDate, lt: endDate } },
                select: { userId: true, savedAt: true },
            },
            comments: {
                include: { user: { select: { id: true, name: true } } },
                orderBy: { createdAt: "desc" },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    const enrichedAllPoints = allPointsWithStats.map((p) => {
        const cleanName = (p.name || "").trim().toLowerCase();
        const createdSeeds = allPointsWithStats.filter(
            (other) =>
                other.id !== p.id &&
                other.category === "chai" &&
                (other.parentId === p.id ||
                    (cleanName !== "" && (other.name || "").trim().toLowerCase() === cleanName))
        ).length;

        const allTimeViews = Math.max(p.analytics?.views || 0, p._count.viewedBy || 0);
        const allTimeSaves = p._count.savedBy || 0;
        const allTimeShares = p.analytics?.shares || 0;
        const allTimeClicks = p.analytics?.clicks || p.linkClicks || 0;
        const allTimeJoins = p.analytics?.joins || 0;

        return {
            ...p,
            createdSeeds,
            allTimeViews,
            allTimeSaves,
            allTimeShares,
            allTimeClicks,
            allTimeJoins,
        };
    });

    const communityPoints = isCommunityMode && activeCommunity
        ? enrichedAllPoints.filter((p) => p.communityId === activeCommunity.id)
        : enrichedAllPoints;

    const scopedPoints = isCommunityMode ? communityPoints : enrichedAllPoints;

    const calcOverviewTotals = (list: typeof enrichedAllPoints) =>
        list
            .filter((p) => p.category !== "chai_support")
            .reduce(
                (acc, p) => {
                    acc.seeds += 1;
                    acc.views += p.allTimeViews;
                    acc.saves += p.allTimeSaves;
                    acc.shares += p.allTimeShares;
                    acc.clicks += p.allTimeClicks;
                    acc.joins += p.allTimeJoins;
                    acc.createdSeeds += p.createdSeeds;
                    return acc;
                },
                { seeds: 0, views: 0, saves: 0, shares: 0, clicks: 0, joins: 0, createdSeeds: 0 }
            );

    const overviewTotals = calcOverviewTotals(scopedPoints);

    // ================= סטטיסטיקות קטגוריות =================
    const globalCatData = computeCategoryStats(enrichedAllPoints, startDate, endDate);
    const communityCatData = isCommunityMode
        ? computeCategoryStats(communityPoints, startDate, endDate)
        : globalCatData;

    // ================= יומן פעילויות ומדינות =================
    const logsInDateRangeGlobal = await prisma.pointActionLog.findMany({
        where: { createdAt: { gte: startDate, lt: endDate } },
        select: { createdAt: true, country: true, action: true, pointId: true },
    });

    const communityPointIdsSet = new Set(communityPoints.map((p) => p.id));
    const logsInDateRangeCommunity = isCommunityMode
        ? logsInDateRangeGlobal.filter((l) => communityPointIdsSet.has(l.pointId))
        : logsInDateRangeGlobal;

    const usersInDateRangeGlobal = await prisma.user.findMany({
        where: userDateFilter,
        select: { country: true },
    });
    const usersInDateRangeCommunity = isCommunityMode
        ? await prisma.user.findMany({
              where: { ...commUserBaseWhere, ...userDateFilter },
              select: { country: true },
          })
        : [];

    const buildCountries = (
        userRows: { country: string | null }[],
        logRows: { country: string | null }[]
    ) => {
        const counts: Record<string, number> = {};
        userRows.forEach((u) => {
            const c = u.country || "IL";
            counts[c] = (counts[c] || 0) + 1;
        });
        logRows.forEach((l) => {
            const c = l.country || "IL";
            counts[c] = (counts[c] || 0) + 1;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        return { top5: sorted.slice(0, 5), others: sorted.slice(5) };
    };

    const globalCountries = buildCountries(usersInDateRangeGlobal, logsInDateRangeGlobal);
    const communityCountries = isCommunityMode
        ? buildCountries(usersInDateRangeCommunity, logsInDateRangeCommunity)
        : globalCountries;

    // ================= נתוני מאקרו עולמיים =================
    const allGlobalLogs = isCommunityMode
        ? await prisma.pointActionLog.findMany({
              select: { country: true, createdAt: true, pointId: true },
          })
        : [];

    const nonSupportAllTime = enrichedAllPoints.filter((p) => p.category !== "chai_support");
    const uniqueGlobalCountries = new Set<string>();
    allGlobalLogs.forEach((l) => {
        if (l.country) uniqueGlobalCountries.add(l.country.toUpperCase());
    });
    if (uniqueGlobalCountries.size === 0) uniqueGlobalCountries.add("IL");

    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const sixtyDaysAgoMs = Date.now() - 60 * 24 * 60 * 60 * 1000;
    const pointCategoryMap = new Map<number, string>();
    nonSupportAllTime.forEach((p) => pointCategoryMap.set(p.id, p.category));

    const categoryActivity: Record<string, { total: number; recent30: number; prev30: number }> = {
        leaf: { total: 0, recent30: 0, prev30: 0 },
        star: { total: 0, recent30: 0, prev30: 0 },
        triangle: { total: 0, recent30: 0, prev30: 0 },
        circle: { total: 0, recent30: 0, prev30: 0 },
        chai: { total: 0, recent30: 0, prev30: 0 },
    };

    let totalGlobalParticipants = 0;
    nonSupportAllTime.forEach((p) => {
        const ptsActivity =
            p.allTimeViews + p.allTimeSaves + p.allTimeJoins + p.allTimeShares + p.allTimeClicks;
        totalGlobalParticipants += ptsActivity;
        if (categoryActivity[p.category]) {
            categoryActivity[p.category].total += Math.max(1, ptsActivity);
        }
    });

    allGlobalLogs.forEach((l) => {
        const cat = pointCategoryMap.get(l.pointId);
        if (!cat || !categoryActivity[cat]) return;
        const ts = new Date(l.createdAt).getTime();
        if (ts >= thirtyDaysAgoMs) categoryActivity[cat].recent30 += 1;
        else if (ts >= sixtyDaysAgoMs) categoryActivity[cat].prev30 += 1;
    });

    const categoryTrends = Object.entries(categoryActivity)
        .map(([category, stats]) => ({
            category,
            total: stats.total,
            isTrendingUp: stats.recent30 >= stats.prev30,
        }))
        .sort((a, b) => b.total - a.total);

    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);

    const seedsThisYear = nonSupportAllTime.filter(
        (p) => new Date(p.createdAt) >= startOfYear
    );
    const seedsBeforeThisYear = nonSupportAllTime.length - seedsThisYear.length;

    const seedsLast30 = nonSupportAllTime.filter(
        (p) => new Date(p.createdAt).getTime() >= thirtyDaysAgoMs
    ).length;
    const seedsBeforeLast30 = nonSupportAllTime.length - seedsLast30;

    let annualGrowthPct = 0;
    let growthLabel = `צמיחה בשנת ${currentYear}`;
    if (seedsBeforeThisYear > 0) {
        annualGrowthPct = Math.round((seedsThisYear.length / seedsBeforeThisYear) * 100);
    } else {
        annualGrowthPct =
            seedsBeforeLast30 > 0
                ? Math.round((seedsLast30 / seedsBeforeLast30) * 100)
                : seedsLast30 > 0
                    ? 100
                    : 0;
        growthLabel = "צמיחה ב-30 הימים האחרונים";
    }

    const interactionsThisYearFromPoints = seedsThisYear.reduce(
        (sum, p) =>
            sum + p.allTimeViews + p.allTimeSaves + p.allTimeJoins + p.allTimeShares + p.allTimeClicks,
        0
    );
    const logsThisYearCount = allGlobalLogs.filter(
        (l) => new Date(l.createdAt) >= startOfYear
    ).length;

    // קיבוץ גרעינים למוקדים גיאוגרפיים לפי המיקום בפועל על המפה (לכלל הגרעינים ולכל קטגוריה בנפרד)
    const placedSeeds = nonSupportAllTime.filter((p) => {
        const lat = Number(p.latitude);
        const lng = Number(p.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
    });

    const placedCountriesSet = new Set<string>();
    placedSeeds.forEach((p) => {
        placedCountriesSet.add(
            getWorldCountryName(Number(p.latitude), Number(p.longitude), p.address)
        );
    });

    const buildMapHotspots = (seedsList: typeof placedSeeds) => {
        type GeoCluster = {
            latSum: number;
            lngSum: number;
            lat: number;
            lng: number;
            count: number;
            communityCount: number;
            sampleAddress: string | null;
        };

        const geoClusters: GeoCluster[] = [];

        seedsList.forEach((p) => {
            const lat = Number(p.latitude);
            const lng = Number(p.longitude);
            const isCurrentComm = Boolean(activeCommunity && p.communityId === activeCommunity.id);

            const existing = geoClusters.find((c) => haversineKm(c.lat, c.lng, lat, lng) <= 250);
            if (existing) {
                existing.count += 1;
                if (isCurrentComm) existing.communityCount += 1;
                existing.latSum += lat;
                existing.lngSum += lng;
                existing.lat = existing.latSum / existing.count;
                existing.lng = existing.lngSum / existing.count;
                if (!existing.sampleAddress && p.address) existing.sampleAddress = p.address;
            } else {
                geoClusters.push({
                    latSum: lat,
                    lngSum: lng,
                    lat,
                    lng,
                    count: 1,
                    communityCount: isCurrentComm ? 1 : 0,
                    sampleAddress: p.address || null,
                });
            }
        });

        const totalPlacedCount = Math.max(seedsList.length, 1);
        return geoClusters
            .sort((a, b) => b.count - a.count)
            .map((c, idx) => ({
                id: `hub-${idx}`,
                label: getWorldRegionLabel(c.lat, c.lng, c.sampleAddress),
                lat: Number(c.lat.toFixed(2)),
                lng: Number(c.lng.toFixed(2)),
                count: c.count,
                percent: Math.round((c.count / totalPlacedCount) * 100),
                communityCount: c.communityCount,
            }));
    };

    const mapHotspots = buildMapHotspots(placedSeeds);
    const mapHotspotsByCategory: Record<string, ReturnType<typeof buildMapHotspots>> = {};
    const categorySeedCounts: Record<string, number> = {};

    CATEGORY_KEYS.forEach((catKey) => {
        const catPlaced = placedSeeds.filter((p) => p.category === catKey);
        mapHotspotsByCategory[catKey] = buildMapHotspots(catPlaced);
        categorySeedCounts[catKey] = nonSupportAllTime.filter((p) => p.category === catKey).length;
    });

    const macroGlobalStats = {
        year: currentYear,
        totalParticipants: Math.max(interactionsThisYearFromPoints, logsThisYearCount),
        countriesCount: placedCountriesSet.size || uniqueGlobalCountries.size,
        totalSeeds: nonSupportAllTime.length,
        seedsThisYear: seedsThisYear.length,
        totalInitiatives: seedsThisYear.filter((p) => p.category === "chai").length,
        leadingCategory: categoryTrends[0]?.category || "chai",
        annualGrowthPct,
        growthLabel,
        categoryTrends,
        mapHotspots,
        mapHotspotsByCategory,
        categorySeedCounts,
    };

    // ================= גרף יומי =================
    const dayNamesHe = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
    const chartData: { label: string; dateStr: string; count: number }[] = [];
    if (!isCommunityMode) {
        const currentDay = new Date(startDate);
        currentDay.setHours(0, 0, 0, 0);
        while (currentDay < endDate) {
            const nextD = new Date(currentDay);
            nextD.setDate(currentDay.getDate() + 1);

            let legacyActivity = 0;
            enrichedAllPoints.forEach((p) => {
                if (p.createdAt >= currentDay && p.createdAt < nextD) legacyActivity++;
                p.viewedBy.forEach((v) => {
                    if (v.viewedAt >= currentDay && v.viewedAt < nextD) legacyActivity++;
                });
                p.savedBy.forEach((s) => {
                    if (s.savedAt >= currentDay && s.savedAt < nextD) legacyActivity++;
                });
            });

            const logsActivity = logsInDateRangeGlobal.filter(
                (log) => log.createdAt >= currentDay && log.createdAt < nextD
            ).length;

            chartData.push({
                label: `יום ${dayNamesHe[currentDay.getDay()]}`,
                dateStr: `${currentDay.getDate()}/${currentDay.getMonth() + 1}`,
                count: legacyActivity + logsActivity,
            });

            currentDay.setDate(currentDay.getDate() + 1);
        }
    }
    const maxDailyCount = Math.max(...chartData.map((d) => d.count), 1);

    // ================= שליפת וסינון משתמשים =================
    const shouldFetchAllUsers = userScope === "all" || Boolean(userSearchQuery);
    const users = await prisma.user.findMany({
        where: {
            ...(isCommunityMode ? commUserBaseWhere : {}),
            ...(shouldFetchAllUsers ? {} : userDateFilter),
            ...(userSearchQuery
                ? {
                      OR: [
                          { name: { contains: userSearchQuery, mode: "insensitive" } },
                          { email: { contains: userSearchQuery, mode: "insensitive" } },
                          { country: { contains: userSearchQuery, mode: "insensitive" } },
                      ],
                  }
                : {}),
        },
        select: {
            id: true,
            name: true,
            email: true,
            isAdmin: true,
            timeSpentMins: true,
            platform: true,
            country: true,
            updatedAt: true,
            _count: { select: { points: true, savedPoints: true, viewedPoints: true, comments: true } },
        },
        orderBy: [{ updatedAt: "desc" }, { timeSpentMins: "desc" }],
        take: 100,
    });

    // ================= סינון ודירוג גרעינים =================
    let filteredAdminPoints = [...scopedPoints];

    if (filterCat) {
        filteredAdminPoints = filteredAdminPoints.filter((p) => p.category === filterCat);
    }

    if (!isCommunityMode) {
        if (filterComm === "NONE") {
            filteredAdminPoints = filteredAdminPoints.filter((p) => !p.communityId);
        } else if (filterComm) {
            filteredAdminPoints = filteredAdminPoints.filter(
                (p) => String(p.communityId || "") === filterComm
            );
        }
    }

    if (searchQuery) {
        const qLower = searchQuery.toLowerCase();
        filteredAdminPoints = filteredAdminPoints.filter(
            (p) =>
                p.name.toLowerCase().includes(qLower) ||
                (p.name_en && p.name_en.toLowerCase().includes(qLower)) ||
                (p.description && p.description.toLowerCase().includes(qLower)) ||
                (p.address && p.address.toLowerCase().includes(qLower)) ||
                (p.user?.name && p.user.name.toLowerCase().includes(qLower)) ||
                (p.user?.email && p.user.email.toLowerCase().includes(qLower)) ||
                (p.community?.name && p.community.name.toLowerCase().includes(qLower)) ||
                (p.community?.name_en && p.community.name_en.toLowerCase().includes(qLower)) ||
                String(p.id) === qLower
        );
    }

    if (sortMode === "saved") {
        filteredAdminPoints.sort((a, b) => b.allTimeSaves - a.allTimeSaves);
    } else if (sortMode === "clicks") {
        filteredAdminPoints.sort((a, b) => b.allTimeClicks - a.allTimeClicks);
    } else if (sortMode === "shares") {
        filteredAdminPoints.sort((a, b) => b.allTimeShares - a.allTimeShares);
    } else if (sortMode === "views") {
        filteredAdminPoints.sort((a, b) => b.allTimeViews - a.allTimeViews);
    } else if (sortMode === "recent") {
        filteredAdminPoints.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    const isFilteringPoints = Boolean(
        searchQuery || sortMode || filterCat || (!isCommunityMode && filterComm)
    );
    const displayedAdminPoints = isFilteringPoints
        ? filteredAdminPoints.slice(0, 40)
        : [...scopedPoints]
              .filter((p) => p.category !== "chai_support")
              .sort(
                  (a, b) =>
                      b.allTimeSaves * 2 +
                      b.allTimeShares * 2 +
                      b.allTimeClicks +
                      b.allTimeViews -
                      (a.allTimeSaves * 2 + a.allTimeShares * 2 + a.allTimeClicks + a.allTimeViews)
              )
              .slice(0, 6);

    // ================= Server Actions =================
    async function deletePointAction(formData: FormData) {
        "use server";
        const currentSession = await auth();
        if (!currentSession?.user?.id) return;

        const adminCheck = await prisma.user.findUnique({
            where: { id: currentSession.user.id },
            select: { isAdmin: true },
        });
        const pointId = Number(formData.get("pointId"));
        if (!pointId) return;

        const target = await prisma.point.findUnique({ where: { id: pointId } });
        if (!target) return;

        let canDelete = Boolean(adminCheck?.isAdmin);
        if (!canDelete && target.communityId) {
            const m = await prisma.communityMember.findFirst({
                where: { userId: currentSession.user.id, communityId: target.communityId, role: "ADMIN" },
            });
            canDelete = Boolean(m);
        }
        if (!canDelete) return;

        await prisma.point.updateMany({
            where: { parentId: pointId },
            data: { parentId: target.parentId },
        });
        await prisma.point.delete({ where: { id: pointId } });
        revalidatePath("/admin");
    }

    async function deleteCommentAction(formData: FormData) {
        "use server";
        const currentSession = await auth();
        if (!currentSession?.user?.id) return;

        const adminCheck = await prisma.user.findUnique({
            where: { id: currentSession.user.id },
            select: { isAdmin: true },
        });
        const commentId = Number(formData.get("commentId"));
        if (!commentId) return;

        const targetComment = await prisma.comment.findUnique({
            where: { id: commentId },
            include: { point: { select: { communityId: true } } },
        });
        if (!targetComment) return;

        let canDelete = Boolean(adminCheck?.isAdmin);
        if (!canDelete && targetComment.point?.communityId) {
            const m = await prisma.communityMember.findFirst({
                where: {
                    userId: currentSession.user.id,
                    communityId: targetComment.point.communityId,
                    role: "ADMIN",
                },
            });
            canDelete = Boolean(m);
        }
        if (!canDelete) return;

        await prisma.comment.delete({ where: { id: commentId } });
        revalidatePath("/admin");
    }

    const avgTimeRingGlobal = Math.min(100, Math.round((Number(avgSessionMinsGlobal) / 15) * 100));
    const avgTimeRingCommunity = Math.min(100, Math.round((Number(avgSessionMinsCommunity) / 15) * 100));

    const modalUserTotals = modalUser
        ? modalUser.points.reduce(
              (acc, mp) => {
                  acc.views += Math.max(mp.analytics?.views || 0, mp._count.viewedBy || 0);
                  acc.saves += mp._count.savedBy || 0;
                  acc.shares += mp.analytics?.shares || 0;
                  acc.clicks += mp.analytics?.clicks || mp.linkClicks || 0;
                  acc.joins += mp.analytics?.joins || 0;
                  return acc;
              },
              { views: 0, saves: 0, shares: 0, clicks: 0, joins: 0 }
          )
        : null;

    // ================= נתונים לייצוא אקסל (קהילה או מערכת מלאה) =================
    const activeCountriesForExport = isCommunityMode
        ? [...communityCountries.top5, ...communityCountries.others]
        : [...globalCountries.top5, ...globalCountries.others];

    const activeCategoriesForExport = isCommunityMode
        ? communityCatData.stats
        : globalCatData.stats;

    const adminExcelData = {
        scopeTitle: isCommunityMode && activeCommunity ? activeCommunity.name : "JSeed Global",
        dateRangeLabel: `${startDate.toLocaleDateString("he-IL")} - ${endDate.toLocaleDateString("he-IL")}`,
        overview: {
            usersCount: isCommunityMode ? totalAllTimeCommunityUsers : totalAllTimeUsers,
            seedsCount: overviewTotals.seeds,
            views: overviewTotals.views,
            saves: overviewTotals.saves,
            shares: overviewTotals.shares,
            clicks: overviewTotals.clicks,
            joins: overviewTotals.joins,
            onlineNow: isCommunityMode ? onlineCommunity : totalOnlineGlobal,
            visitorsInRange: isCommunityMode ? totalSessionsCommunity : totalSessionsGlobal,
            avgSessionMins: isCommunityMode ? avgSessionMinsCommunity : avgSessionMinsGlobal,
            interactionsInRange: isCommunityMode
                ? communityCatData.grandTotalInteractions
                : globalCatData.grandTotalInteractions,
        },
        categories: activeCategoriesForExport.map((c: any) => ({
            label: c.meta.label,
            pointsCount: c.pointsCount,
            uniqueUsers: c.uniqueUsers,
            views: c.views,
            saves: c.saves,
            clicks: c.clicks,
        })),
        countries: activeCountriesForExport.map(([country, count]) => ({ country, count })),
        points: scopedPoints
            .filter((p) => p.category !== "chai_support")
            .map((p) => ({
                id: p.id,
                name: p.name,
                category: p.category,
                communityName: p.community?.name || "כללי",
                address: p.address || "סומן במפה",
                creatorName: p.user?.name || "ללא שם",
                creatorEmail: p.user?.email || "-",
                createdAt: new Date(p.createdAt).toLocaleDateString("he-IL"),
                views: p.allTimeViews,
                saves: p.allTimeSaves,
                shares: p.allTimeShares,
                clicks: p.allTimeClicks,
                joins: p.allTimeJoins,
                createdSeeds: p.createdSeeds,
            })),
        users: users.map((u) => ({
            name: u.name || "ללא שם",
            email: u.email || "-",
            country: u.country || "לא ידוע",
            platform: u.platform === "PWA" ? "אפליקציה (PWA)" : "אתר (WEB)",
            timeSpentMins: u.timeSpentMins,
            pointsCount: u._count.points,
            savedPointsCount: u._count.savedPoints,
        })),
    };

    // קוביית מדינות
    const renderCountriesBox = (
        title: string,
        data: { top5: [string, number][]; others: [string, number][] },
        accentBorder = "border-blue-500/30"
    ) => (
        <div className={`bg-gradient-to-b from-[#141418] to-[#0c0c0f] border ${accentBorder} rounded-2xl p-5 shadow-xl h-full`}>
            <h3 className="text-base font-bold text-blue-400 mb-4">{title}</h3>
            {data.top5.length === 0 ? (
                <p className="text-gray-400 text-sm">אין נתוני משתמשים בטווח זמן זה.</p>
            ) : (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {data.top5.map(([country, count]) => (
                            <div
                                key={country}
                                className="bg-black/50 border border-gray-800 p-2.5 rounded-xl flex items-center justify-between shadow-sm"
                            >
                                <span className="text-lg">{getFlagEmoji(country)}</span>
                                <span className="text-xs font-bold text-gray-300 truncate px-1">{country}</span>
                                <span className="text-base font-black text-blue-400">{count}</span>
                            </div>
                        ))}
                    </div>

                    {data.others.length > 0 && (
                        <details className="mt-3 border-t border-gray-800/60 pt-2.5 text-xs">
                            <summary className="cursor-pointer text-gray-400 hover:text-blue-400 font-bold select-none">
                                הצג עוד ({data.others.length} מדינות)
                            </summary>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
                                {data.others.map(([country, count]) => (
                                    <div
                                        key={country}
                                        className="bg-black/30 border border-gray-800/80 p-2 rounded-lg flex items-center justify-between"
                                    >
                                        <span>{getFlagEmoji(country)}</span>
                                        <span className="text-gray-400 truncate flex-1 text-right px-1">{country}</span>
                                        <span className="font-bold text-blue-400">{count}</span>
                                    </div>
                                ))}
                            </div>
                        </details>
                    )}
                </>
            )}
        </div>
    );

    // טבלת קטגוריות (כותרות טקסט נקיות)
    const renderCategoriesTable = (title: string, stats: any[], borderClass = "border-yellow-500/30") => (
        <div className={`bg-gradient-to-b from-[#141418] to-[#0c0c0f] border ${borderClass} rounded-2xl p-5 shadow-xl flex flex-col justify-between overflow-hidden h-full`}>
            <div>
                <h3 className="text-base font-bold text-yellow-400 mb-1">{title}</h3>
                <p className="text-xs text-gray-400 mb-4">סיכום גרעינים, צפיות ושמירות בתקופה הנבחרת</p>
            </div>
            <div className="overflow-x-auto border border-gray-800/90 rounded-xl">
                <table className="w-full text-right text-xs sm:text-sm border-collapse">
                    <thead>
                        <tr className="bg-black/60 text-gray-400 border-b border-gray-800 text-[11px]">
                            <th className="p-2.5">קטגוריה</th>
                            <th className="p-2.5 text-center">גרעינים</th>
                            <th className="p-2.5 text-center">משתמשים</th>
                            <th className="p-2.5 text-center">צפיות</th>
                            <th className="p-2.5 text-center">שמירות</th>
                            <th className="p-2.5 text-center">קליקים</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stats.map((cat) => (
                            <tr key={cat.key} className="border-b border-gray-800/50 hover:bg-white/[0.02]">
                                <td className="p-2.5 font-bold flex items-center gap-1.5 whitespace-nowrap">
                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.meta.color }} />
                                    <img src={cat.meta.icon} alt="" className="w-4 h-4 object-contain" />
                                    <span>{cat.meta.label}</span>
                                </td>
                                <td className="p-2.5 text-center font-bold text-white">{cat.pointsCount}</td>
                                <td className="p-2.5 text-center text-gray-300">{cat.uniqueUsers}</td>
                                <td className="p-2.5 text-center text-gray-300">{cat.views}</td>
                                <td className="p-2.5 text-center font-bold text-yellow-400">{cat.saves}</td>
                                <td className="p-2.5 text-center font-bold text-blue-400">{cat.clicks}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );

    // 4 כרטיסי ליבה (טקסט ונתונים נקיים)
    const renderCoreKpiGrid = (
        opts: {
            onlineTotal: number;
            onlineUsers: number;
            onlineVisitors?: number;
            sessionsTotal: number;
            pwa: number;
            web: number;
            avgMins: string;
            ringPct: number;
            interactionsTotal: number;
            viewsTotal: number;
            savesTotal: number;
        },
        compact = false
    ) => (
        <div className={`grid gap-4 ${compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"}`}>
            <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-green-500/40 p-4 rounded-2xl relative shadow-[0_0_25px_rgba(34,197,94,0.08)] flex flex-col justify-between">
                <div className="flex justify-between items-center">
                    <span className="text-gray-300 text-xs font-bold">מחוברים כעת (Live)</span>
                    <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                </div>
                <div className="my-2.5">
                    <span className="text-4xl font-black text-green-400">{opts.onlineTotal}</span>
                    <span className="text-xs text-gray-400 mr-2">פעילים כעת</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-400 pt-2.5 border-t border-gray-800/80">
                    <span>רשומים: <strong className="text-white">{opts.onlineUsers}</strong></span>
                    {opts.onlineVisitors !== undefined && (
                        <span>אורחים: <strong className="text-white">{opts.onlineVisitors}</strong></span>
                    )}
                </div>
            </div>

            <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 p-4 rounded-2xl flex flex-col justify-between">
                <span className="text-gray-300 text-xs font-bold">מבקרים בטווח הנבחר</span>
                <div className="my-2.5">
                    <span className="text-3xl font-black text-yellow-400">{opts.sessionsTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-400 pt-2.5 border-t border-gray-800/80">
                    <span>אפליקציה: <strong className="text-yellow-400">{opts.pwa}</strong></span>
                    <span>אתר: <strong className="text-white">{opts.web}</strong></span>
                </div>
            </div>

            <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 p-4 rounded-2xl flex items-center justify-between">
                <div className="flex flex-col justify-between h-full">
                    <span className="text-gray-300 text-xs font-bold">ממוצע שהות (כולל)</span>
                    <div className="my-2">
                        <span className="text-2xl font-black text-yellow-400">{opts.avgMins}</span>
                        <span className="text-xs text-gray-300 mr-1">דקות</span>
                    </div>
                </div>
                <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#27272a" strokeWidth="3.5" />
                        <circle
                            cx="18"
                            cy="18"
                            r="15.915"
                            fill="transparent"
                            stroke="#fbbf24"
                            strokeWidth="3.5"
                            strokeDasharray={`${opts.ringPct} ${100 - opts.ringPct}`}
                            strokeLinecap="round"
                        />
                    </svg>
                    <span className="absolute text-[10px] font-bold text-yellow-400">{opts.avgMins}m</span>
                </div>
            </div>

            <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 p-4 rounded-2xl flex flex-col justify-between">
                <span className="text-gray-300 text-xs font-bold">אינטראקציות בטווח</span>
                <div className="my-2.5">
                    <span className="text-3xl font-black text-yellow-400">{opts.interactionsTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-300 pt-2.5 border-t border-gray-800/80">
                    <span>צפיות: <strong>{opts.viewsTotal}</strong></span>
                    <span>שמירות: <strong className="text-yellow-400">{opts.savesTotal}</strong></span>
                </div>
            </div>
        </div>
    );

    const sortOptions = [
        { id: "views", label: "הכי נצפים" },
        { id: "saved", label: "הכי שמורים" },
        { id: "shares", label: "הכי משותפים" },
        { id: "clicks", label: "כניסות לאתר" },
        { id: "recent", label: "אחרונים" },
    ];

    return (
        <div className="min-h-screen bg-[#070709] text-white p-4 sm:p-8 font-sans" dir="rtl">
            {/* ================= HEADER ================= */}
            <div className="max-w-7xl mx-auto flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 pb-6 border-b border-yellow-500/20">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/50 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.2)]">
                        <img src="/icons/ui/logo/logo2.png" alt="JSeed" className="w-8 h-8 object-contain" />
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-l from-yellow-300 via-yellow-500 to-yellow-600">
                            {isCommunityMode && activeCommunity
                                ? `${activeCommunity.name} - Management and Control`
                                : "JSeed - Management and Control"}
                        </h1>
                        <p className="text-gray-400 text-sm mt-0.5">
                            מציג נתונים מ- {startDate.toLocaleDateString("he-IL")} עד {endDate.toLocaleDateString("he-IL")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href={buildUrl({ offset: offset + 1 })}
                            className="bg-gray-800 text-yellow-500 px-3 py-2 rounded-lg hover:bg-gray-700 transition text-sm font-bold"
                            title={`ל${labelHe} הקודם`}
                        >
                            ← הקודם
                        </Link>
                        {offset > 0 ? (
                            <Link
                                href={buildUrl({ offset: offset - 1 })}
                                className="bg-gray-800 text-yellow-500 px-3 py-2 rounded-lg hover:bg-gray-700 transition text-sm font-bold"
                                title={`ל${labelHe} הבא`}
                            >
                                הבא →
                            </Link>
                        ) : (
                            <div className="px-3 py-2 rounded-lg text-sm font-bold text-gray-600 cursor-not-allowed">הבא →</div>
                        )}
                    </div>

                    <div className="flex bg-black/60 border border-gray-800 rounded-xl p-1 justify-between shadow-inner overflow-x-auto shrink-0">
                        <Link
                            href={buildUrl({ rangeType: "week", offset: 0 })}
                            className={`whitespace-nowrap px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                rangeType === "week" ? "bg-yellow-500 text-black shadow-md" : "text-gray-400 hover:text-white"
                            }`}
                        >
                            שבוע
                        </Link>
                        <Link
                            href={buildUrl({ rangeType: "month", offset: 0 })}
                            className={`whitespace-nowrap px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                rangeType === "month" ? "bg-yellow-500 text-black shadow-md" : "text-gray-400 hover:text-white"
                            }`}
                        >
                            חודש
                        </Link>
                        <Link
                            href={buildUrl({ rangeType: "year", offset: 0 })}
                            className={`whitespace-nowrap px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                rangeType === "year" ? "bg-yellow-500 text-black shadow-md" : "text-gray-400 hover:text-white"
                            }`}
                        >
                            שנה
                        </Link>
                    </div>

                    <AdminExcelExportButton data={adminExcelData} />

                    <Link
                        href="/"
                        title="חזרה למפה"
                        aria-label="חזרה למפה"
                        className="bg-gray-900 hover:bg-gray-800 border border-yellow-500/40 text-yellow-400 p-2.5 rounded-xl transition shadow-lg shrink-0 flex items-center justify-center"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                        </svg>
                    </Link>
                </div>
            </div>

            <div className="max-w-7xl mx-auto space-y-8">
                {/* בורר תצוגת קהילות */}
                {(isSystemAdmin || allCommunitiesForSwitcher.length > 1) && (
                    <div className="flex flex-wrap items-center gap-2 bg-[#111115] border border-gray-800 p-2.5 rounded-2xl">
                        <span className="text-xs font-bold text-gray-400 px-2">תצוגה:</span>
                        {isSystemAdmin && (
                            <Link
                                href={buildUrl({ communityId: null, showUser: null, q: "", userQ: "", comm: "" })}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                                    !isCommunityMode
                                        ? "bg-yellow-500 text-black shadow"
                                        : "bg-black/50 text-gray-300 border border-gray-800 hover:border-yellow-500/40"
                                }`}
                            >
                                מבט מערכת מלא
                            </Link>
                        )}
                        {allCommunitiesForSwitcher.map((comm) => (
                            <Link
                                key={comm.id}
                                href={buildUrl({ communityId: comm.id, showUser: null, q: "", userQ: "", comm: "" })}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                                    activeCommunity?.id === comm.id
                                        ? "bg-yellow-500 text-black shadow"
                                        : "bg-black/50 text-gray-300 border border-gray-800 hover:border-yellow-500/40"
                                }`}
                            >
                                {comm.name}
                            </Link>
                        ))}
                    </div>
                )}

                {/* רצועת מבט-על (כל הזמנים) — מידע וטקסט בלבד */}
                <div className="bg-gradient-to-l from-yellow-500/10 via-[#121216] to-[#121216] border border-yellow-500/30 rounded-2xl p-4 sm:p-5 shadow-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-extrabold text-yellow-400 tracking-wide">
                            {isCommunityMode && activeCommunity
                                ? `מבט-על · קהילת ${activeCommunity.name} (כל הזמנים)`
                                : "מבט-על כללי על הפלטפורמה (כל הזמנים)"}
                        </span>
                        <span className="text-[11px] text-gray-400">
                            {isCommunityMode
                                ? "נתונים מצטברים של הקהילה שלך בלבד"
                                : "נתונים מצטברים מכלל הגרעינים והמשתמשים"}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-center">
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-white">
                                {(isCommunityMode ? totalAllTimeCommunityUsers : totalAllTimeUsers).toLocaleString()}
                            </div>
                            <div className="text-[10px] text-gray-400 mt-0.5">
                                {isCommunityMode ? "חברי קהילה" : "משתמשים רשומים"}
                            </div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-yellow-400">{overviewTotals.seeds.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">סה״כ גרעינים</div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-white">{overviewTotals.views.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">צפיות</div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-yellow-400">{overviewTotals.saves.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">שמירות</div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-yellow-200">{overviewTotals.shares.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">שיתופים</div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl">
                            <div className="text-lg font-black text-blue-400">{overviewTotals.clicks.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">כניסות לאתר</div>
                        </div>
                        <div className="bg-black/50 border border-gray-800/80 p-2.5 rounded-xl col-span-2 sm:col-span-1">
                            <div className="text-lg font-black text-green-400">{overviewTotals.joins.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">השתתפויות</div>
                        </div>
                    </div>
                </div>

                {/* קודי גישה */}
                {isCommunityMode && activeCommunity ? (
                    <CommunityCodesCard
                        community={{
                            id: activeCommunity.id,
                            name: activeCommunity.name,
                            name_en: activeCommunity.name_en,
                            description: activeCommunity.description,
                            isPublic: activeCommunity.isPublic,
                            membersCount: activeCommunity._count.members,
                            pointsCount: activeCommunity._count.points,
                            inviteCodes: activeCommunity.inviteCodes,
                        }}
                    />
                ) : (
                    <AdminCommunitiesSection />
                )}

                {/* ========================================================================
                    מצב מנהל קהילה
                    ======================================================================== */}
                {isCommunityMode && activeCommunity ? (
                    <>
                        {/* חיפוש ודירוג גרעינים — רק שלו */}
                        <div id="seed-explorer" className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-yellow-400">
                                        חיפוש ודירוג גרעינים · {activeCommunity.name}
                                    </h2>
                                    <p className="text-xs text-gray-400 mt-0.5">
                                        מציג רק גרעינים המשויכים לקהילה שלך ({scopedPoints.length} בסה״כ)
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {sortOptions.map((s) => (
                                        <Link
                                            key={s.id}
                                            href={buildUrl({ sort: s.id }, "#seed-explorer")}
                                            scroll={false}
                                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                                sortMode === s.id
                                                    ? "bg-yellow-500 text-black border-yellow-400"
                                                    : "bg-black/60 text-gray-300 border-gray-700"
                                            }`}
                                        >
                                            {s.label}
                                        </Link>
                                    ))}
                                </div>
                            </div>

                            <form method="GET" action="/admin#seed-explorer" className="flex flex-col sm:flex-row gap-3 mb-6">
                                <input type="hidden" name="communityId" value={String(activeCommunity.id)} />
                                <input type="hidden" name="rangeType" value={rangeType} />
                                <input type="hidden" name="offset" value={offset.toString()} />
                                {userSearchQuery && <input type="hidden" name="userQ" value={userSearchQuery} />}
                                {userScope && <input type="hidden" name="userScope" value={userScope} />}
                                <input
                                    type="text"
                                    name="q"
                                    defaultValue={searchQuery}
                                    placeholder="חפשי גרעין בקהילה לפי שם, תיאור, כתובת, מעלה או ID..."
                                    className="flex-1 bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                />
                                <select
                                    name="cat"
                                    defaultValue={filterCat}
                                    className="bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                >
                                    <option value="">כל הקטגוריות</option>
                                    <option value="leaf">קהילה</option>
                                    <option value="star">רוח</option>
                                    <option value="triangle">מורשת</option>
                                    <option value="circle">עסקים</option>
                                    <option value="chai">יוזמות</option>
                                </select>
                                <input type="hidden" name="sort" value={sortMode} />
                                <button type="submit" className="bg-yellow-500 text-black px-6 py-3 rounded-xl font-bold text-sm hover:bg-yellow-400 transition">
                                    חיפוש
                                </button>
                                {isFilteringPoints && (
                                    <Link
                                        href={buildUrl({ q: "", cat: "", sort: "" }, "#seed-explorer")}
                                        scroll={false}
                                        className="bg-gray-800 text-gray-300 px-5 py-3 rounded-xl hover:bg-gray-700 transition flex items-center justify-center text-sm border border-gray-700"
                                    >
                                        איפוס
                                    </Link>
                                )}
                            </form>

                            {displayedAdminPoints.length === 0 ? (
                                <p className="text-gray-400 text-center py-8">אין עדיין גרעינים תואמים בקהילה זו.</p>
                            ) : (
                                <div className="space-y-4">
                                    {displayedAdminPoints.map((p) => {
                                        const catMeta = CATEGORY_META[p.category] || CATEGORY_META.leaf;
                                        const images =
                                            p.imageUrls && p.imageUrls.length > 0
                                                ? p.imageUrls
                                                : p.imageUrl
                                                    ? [p.imageUrl]
                                                    : [];
                                        return (
                                            <div key={p.id} className="bg-black/50 border border-gray-800 hover:border-yellow-500/40 rounded-2xl p-4 sm:p-5 transition">
                                                <div className="flex flex-col xl:flex-row justify-between gap-4">
                                                    <div className="flex flex-col sm:flex-row gap-4 flex-1">
                                                        {images.length > 0 ? (
                                                            <img src={images[0]} alt={p.name} className="w-full sm:w-24 h-24 object-cover rounded-xl border border-gray-700 shrink-0" />
                                                        ) : (
                                                            <div className="w-full sm:w-24 h-24 bg-gray-900 rounded-xl border border-gray-800 flex items-center justify-center text-gray-600 text-xs shrink-0">
                                                                ללא תמונה
                                                            </div>
                                                        )}
                                                        <div className="space-y-1.5 flex-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-md font-mono">#{p.id}</span>
                                                                <span className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1.5">
                                                                    <img src={catMeta.icon} alt="" className="w-3.5 h-3.5 object-contain" />
                                                                    {catMeta.label}
                                                                </span>
                                                                <h3 className="text-lg font-bold text-white">{p.name}</h3>
                                                            </div>
                                                            {p.description && <p className="text-xs text-gray-400 line-clamp-2 max-w-2xl">{p.description}</p>}
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-gray-400 pt-1">
                                                                <div>מיקום: {p.address || "סומן במפה"}</div>
                                                                <div>נוצר ב: {new Date(p.createdAt).toLocaleDateString("he-IL")}</div>
                                                                <div>מעלה: {p.user?.name || "ללא שם"}</div>
                                                                {p.website && (
                                                                    <a href={p.website} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate inline-flex items-center gap-1">
                                                                        <AppIcon name="website" size={12} />
                                                                        <span className="truncate">{p.website}</span>
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col justify-between items-start xl:items-end gap-3 border-t xl:border-t-0 border-gray-800 pt-3 xl:pt-0 shrink-0">
                                                        <div className="flex flex-wrap gap-2">
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-white">{p.allTimeViews}</div>
                                                                <div className="text-[10px] text-gray-400">צפיות</div>
                                                            </div>
                                                            <div className="bg-yellow-500/10 border border-yellow-500/30 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-yellow-400">{p.allTimeSaves}</div>
                                                                <div className="text-[10px] text-yellow-500/80">שמירות</div>
                                                            </div>
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-yellow-200">{p.allTimeShares}</div>
                                                                <div className="text-[10px] text-gray-400">שיתופים</div>
                                                            </div>
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-blue-400">{p.allTimeClicks}</div>
                                                                <div className="text-[10px] text-gray-400">לאתר</div>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <Link
                                                                href={`/my-points/analytics?pointId=${p.id}&from=admin&communityId=${activeCommunity.id}`}
                                                                className="bg-yellow-500/15 hover:bg-yellow-500 hover:text-black border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                            >
                                                                <AppIcon name="analytics" size={13} />
                                                                <span>פירוט גרעין</span>
                                                            </Link>
                                                            <Link
                                                                href={`/?point=${p.id}`}
                                                                className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                            >
                                                                <AppIcon name="map" size={13} />
                                                                <span>במפה</span>
                                                            </Link>
                                                            <form action={deletePointAction}>
                                                                <input type="hidden" name="pointId" value={p.id} />
                                                                <button
                                                                    type="submit"
                                                                    className="bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-red-400 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                                >
                                                                    <AppIcon name="delete" size={13} />
                                                                    <span>מחיקה</span>
                                                                </button>
                                                            </form>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* משתמשים פעילים בקהילה שלו */}
                        <div id="users-section" className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-5">
                                <div>
                                    <h2 className="text-xl font-bold text-yellow-400">
                                        משתמשים פעילים בקהילה ({users.length})
                                    </h2>
                                    <p className="text-xs text-gray-400 mt-0.5">חברי קהילת {activeCommunity.name}</p>
                                </div>
                                <div className="flex bg-black/60 border border-gray-800 rounded-xl p-1 text-xs font-bold">
                                    <Link
                                        href={buildUrl({ userScope: "period" }, "#users-section")}
                                        scroll={false}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            !shouldFetchAllUsers ? "bg-yellow-500 text-black" : "text-gray-400 hover:text-white"
                                        }`}
                                    >
                                        פעילים בתקופה
                                    </Link>
                                    <Link
                                        href={buildUrl({ userScope: "all" }, "#users-section")}
                                        scroll={false}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            shouldFetchAllUsers ? "bg-yellow-500 text-black" : "text-gray-400 hover:text-white"
                                        }`}
                                    >
                                        כל חברי הקהילה ({totalAllTimeCommunityUsers})
                                    </Link>
                                </div>
                            </div>

                            <div className="overflow-x-auto border border-gray-800 rounded-xl">
                                <table className="w-full text-right border-collapse text-sm">
                                    <thead>
                                        <tr className="bg-black/60 border-b border-gray-800 text-yellow-500 text-xs">
                                            <th className="p-4">סטטוס</th>
                                            <th className="p-4">שם ומייל</th>
                                            <th className="p-4 text-center">מדינה</th>
                                            <th className="p-4">פלטפורמה</th>
                                            <th className="p-4 text-center">זמן באתר</th>
                                            <th className="p-4 text-center">גרעינים</th>
                                            <th className="p-4 text-center">פרטים</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="p-8 text-center text-gray-500">
                                                    אין משתמשים פעילים בקהילה בטווח זה.
                                                </td>
                                            </tr>
                                        ) : (
                                            users.map((u) => (
                                                <tr key={u.id} className="border-b border-gray-800/70 hover:bg-white/[0.02]">
                                                    <td className="p-4 whitespace-nowrap">
                                                        {u.updatedAt >= fiveMinutesAgo ? (
                                                            <span className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 text-green-400 px-2.5 py-1 rounded-full text-xs font-bold">
                                                                מחובר
                                                            </span>
                                                        ) : (
                                                            <span className="text-gray-500 text-xs">לא מקוון</span>
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="font-bold text-white">{u.name || "ללא שם"}</div>
                                                        {u.email && <div className="text-gray-500 text-[11px]">{u.email}</div>}
                                                    </td>
                                                    <td className="p-4 text-center text-xl">{getFlagEmoji(u.country)}</td>
                                                    <td className="p-4 text-xs">{u.platform === "PWA" ? "אפליקציה" : "אתר"}</td>
                                                    <td className="p-4 text-center text-gray-300 font-mono text-xs">{u.timeSpentMins} דק&apos;</td>
                                                    <td className="p-4 text-center font-bold text-white">{u._count.points}</td>
                                                    <td className="p-4 text-center">
                                                        <Link
                                                            href={buildUrl({ showUser: u.id }, "#users-section")}
                                                            scroll={false}
                                                            className="bg-yellow-500/10 hover:bg-yellow-500 hover:text-black border border-yellow-500/40 text-yellow-400 px-3 py-1 rounded-lg text-xs font-bold transition"
                                                        >
                                                            כרטיס משתמש
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* פיצול ימין (הקהילה שלי) ושמאל (כל הנתונים בעולם) */}
                        <div className="pt-4 border-t border-yellow-500/20 space-y-6">
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                <div className="bg-yellow-500/10 border border-yellow-500/40 rounded-2xl px-5 py-3 flex items-center justify-between">
                                    <span className="font-extrabold text-yellow-400 text-base">
                                        הקהילה שלי · {activeCommunity.name}
                                    </span>
                                    <span className="text-xs text-yellow-200/80">טווח: {labelHe}</span>
                                </div>
                                <div className="bg-blue-500/10 border border-blue-500/40 rounded-2xl px-5 py-3 flex items-center justify-between">
                                    <span className="font-extrabold text-blue-400 text-base">
                                        כל הנתונים בעולם (Global)
                                    </span>
                                    <span className="text-xs text-blue-200/80">טווח: {labelHe}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
                                <div>
                                    {renderCoreKpiGrid(
                                        {
                                            onlineTotal: onlineCommunity,
                                            onlineUsers: onlineCommunity,
                                            sessionsTotal: totalSessionsCommunity,
                                            pwa: pwaCommunity,
                                            web: webCommunity,
                                            avgMins: avgSessionMinsCommunity,
                                            ringPct: avgTimeRingCommunity,
                                            interactionsTotal: communityCatData.grandTotalInteractions,
                                            viewsTotal: communityCatData.totalViews,
                                            savesTotal: communityCatData.totalSaves,
                                        },
                                        true
                                    )}
                                </div>
                                <div>
                                    {renderCoreKpiGrid(
                                        {
                                            onlineTotal: totalOnlineGlobal,
                                            onlineUsers: onlineUsersGlobal,
                                            onlineVisitors: onlineVisitorsGlobal,
                                            sessionsTotal: totalSessionsGlobal,
                                            pwa: pwaGlobal,
                                            web: webGlobal,
                                            avgMins: avgSessionMinsGlobal,
                                            ringPct: avgTimeRingGlobal,
                                            interactionsTotal: globalCatData.grandTotalInteractions,
                                            viewsTotal: globalCatData.totalViews,
                                            savesTotal: globalCatData.totalSaves,
                                        },
                                        true
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
                                {renderCountriesBox(
                                    `תפוצת משתמשים ופעילויות לפי מדינות (${activeCommunity.name})`,
                                    communityCountries,
                                    "border-yellow-500/30"
                                )}
                                {renderCountriesBox(
                                    "תפוצת משתמשים ופעילויות לפי מדינות (כל העולם)",
                                    globalCountries,
                                    "border-blue-500/30"
                                )}
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
                                {renderCategoriesTable(
                                    `פופולריות לפי קטגוריות · ${activeCommunity.name}`,
                                    communityCatData.stats,
                                    "border-yellow-500/30"
                                )}
                                {renderCategoriesTable(
                                    "פופולריות לפי קטגוריות · כל העולם",
                                    globalCatData.stats,
                                    "border-blue-500/30"
                                )}
                            </div>
                        </div>

                        <CommunityManagerInsights
                            key={activeCommunity.id}
                            communityId={activeCommunity.id}
                            communityName={activeCommunity.name}
                            totals={{
                                views: overviewTotals.views,
                                saves: overviewTotals.saves,
                                shares: overviewTotals.shares,
                                clicks: overviewTotals.clicks,
                                joins: overviewTotals.joins,
                                createdSeeds: overviewTotals.createdSeeds,
                            }}
                            communityPoints={communityPoints
                                .filter((p) => p.category !== "chai_support")
                                .map((p) => ({
                                    id: p.id,
                                    name: p.name,
                                    budget: p.budget ?? null,
                                }))}
                            globalStats={macroGlobalStats}
                        />
                    </>
                ) : (
                    /* ========================================================================
                       מצב מנהל מערכת מלא (Global)
                       ======================================================================== */
                    <>
                        {renderCoreKpiGrid({
                            onlineTotal: totalOnlineGlobal,
                            onlineUsers: onlineUsersGlobal,
                            onlineVisitors: onlineVisitorsGlobal,
                            sessionsTotal: totalSessionsGlobal,
                            pwa: pwaGlobal,
                            web: webGlobal,
                            avgMins: avgSessionMinsGlobal,
                            ringPct: avgTimeRingGlobal,
                            interactionsTotal: globalCatData.grandTotalInteractions,
                            viewsTotal: globalCatData.totalViews,
                            savesTotal: globalCatData.totalSaves,
                        })}

                        {renderCountriesBox(
                            `תפוצת משתמשים ופעילויות לפי מדינות (${labelHe} נבחר)`,
                            globalCountries,
                            "border-blue-500/30"
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            <div className="lg:col-span-7">
                                {renderCategoriesTable("פופולריות לפי קטגוריות", globalCatData.stats)}
                            </div>

                            <div className="lg:col-span-5 bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-yellow-400">גרף אינטראקציות יומי</h2>
                                    <p className="text-xs text-gray-400 mb-6">צפיות ושמירות לאורך התקופה ({chartData.length} ימים)</p>
                                </div>
                                <div className="flex items-end justify-start gap-1 h-56 pt-8 pb-2 px-1 border-b border-gray-800 overflow-x-auto overflow-y-hidden snap-x custom-scrollbar">
                                    {chartData.map((day, idx) => {
                                        const heightPercent = Math.max(8, Math.round((day.count / maxDailyCount) * 100));
                                        return (
                                            <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group min-w-[14px] sm:min-w-[20px] snap-center">
                                                {(periodDays <= 31 || idx % Math.ceil(periodDays / 15) === 0 || day.count === maxDailyCount) && (
                                                    <span className="text-[9px] font-bold text-yellow-400 mb-1.5 opacity-90">
                                                        {day.count > 0 ? day.count : ""}
                                                    </span>
                                                )}
                                                <div
                                                    title={`${day.dateStr}: ${day.count} פעולות`}
                                                    className="w-full max-w-[38px] rounded-t-sm bg-gradient-to-t from-yellow-700/60 via-yellow-500 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.25)] transition-all duration-300 hover:brightness-125 cursor-pointer"
                                                    style={{ height: `${heightPercent}%` }}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* מנוע חיפוש ודירוג גרעינים — כל המערכת */}
                        <div id="seed-explorer" className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-yellow-400">חיפוש ודירוג גרעינים</h2>
                                    <p className="text-xs text-gray-400 mt-0.5">
                                        {isFilteringPoints
                                            ? `מציג ${displayedAdminPoints.length} תוצאות תואמות לחיפוש`
                                            : "מציג את הגרעינים המובילים · חפשי כל גרעין כדי לראות את מלוא הנתונים והתגובות שלו"}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {sortOptions.map((s) => (
                                        <Link
                                            key={s.id}
                                            href={buildUrl({ sort: s.id }, "#seed-explorer")}
                                            scroll={false}
                                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                                sortMode === s.id
                                                    ? "bg-yellow-500 text-black border-yellow-400"
                                                    : "bg-black/60 text-gray-300 border-gray-700"
                                            }`}
                                        >
                                            {s.label}
                                        </Link>
                                    ))}
                                </div>
                            </div>

                            <form method="GET" action="/admin#seed-explorer" className="flex flex-col sm:flex-row gap-3 mb-6">
                                <input type="hidden" name="rangeType" value={rangeType} />
                                <input type="hidden" name="offset" value={offset.toString()} />
                                {userSearchQuery && <input type="hidden" name="userQ" value={userSearchQuery} />}
                                {userScope && <input type="hidden" name="userScope" value={userScope} />}
                                <input
                                    type="text"
                                    name="q"
                                    defaultValue={searchQuery}
                                    placeholder="חפשי גרעין לפי שם, קהילה, תיאור, כתובת, מעלה, מייל או ID..."
                                    className="flex-1 bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                />
                                <select
                                    name="cat"
                                    defaultValue={filterCat}
                                    className="bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                >
                                    <option value="">כל הקטגוריות</option>
                                    <option value="leaf">קהילה</option>
                                    <option value="star">רוח</option>
                                    <option value="triangle">מורשת</option>
                                    <option value="circle">עסקים</option>
                                    <option value="chai">יוזמות</option>
                                </select>
                                <select
                                    name="comm"
                                    defaultValue={filterComm}
                                    className="bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                >
                                    <option value="">כל הקהילות</option>
                                    <option value="NONE">ללא קהילה (כללי)</option>
                                    {allCommunitiesForSwitcher.map((c) => (
                                        <option key={c.id} value={String(c.id)}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                                <input type="hidden" name="sort" value={sortMode} />
                                <button type="submit" className="bg-yellow-500 text-black px-6 py-3 rounded-xl font-bold text-sm hover:bg-yellow-400 transition">
                                    חיפוש
                                </button>
                                {isFilteringPoints && (
                                    <Link
                                        href={buildUrl({ q: "", cat: "", comm: "", sort: "" }, "#seed-explorer")}
                                        scroll={false}
                                        className="bg-gray-800 text-gray-300 px-5 py-3 rounded-xl hover:bg-gray-700 transition flex items-center justify-center text-sm border border-gray-700"
                                    >
                                        איפוס
                                    </Link>
                                )}
                            </form>

                            {displayedAdminPoints.length === 0 ? (
                                <p className="text-gray-400 text-center py-8">לא נמצאו גרעינים תואמים לחיפוש.</p>
                            ) : (
                                <div className="space-y-4">
                                    {displayedAdminPoints.map((p) => {
                                        const catMeta = CATEGORY_META[p.category] || CATEGORY_META.leaf;
                                        const images =
                                            p.imageUrls && p.imageUrls.length > 0
                                                ? p.imageUrls
                                                : p.imageUrl
                                                    ? [p.imageUrl]
                                                    : [];

                                        return (
                                            <div key={p.id} className="bg-black/50 border border-gray-800 hover:border-yellow-500/40 rounded-2xl p-4 sm:p-5 transition">
                                                <div className="flex flex-col xl:flex-row justify-between gap-4">
                                                    <div className="flex flex-col sm:flex-row gap-4 flex-1">
                                                        {images.length > 0 ? (
                                                            <img src={images[0]} alt={p.name} className="w-full sm:w-24 h-24 object-cover rounded-xl border border-gray-700 shrink-0" />
                                                        ) : (
                                                            <div className="w-full sm:w-24 h-24 bg-gray-900 rounded-xl border border-gray-800 flex items-center justify-center text-gray-600 text-xs shrink-0">
                                                                ללא תמונה
                                                            </div>
                                                        )}
                                                        <div className="space-y-1.5 flex-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-md font-mono">#{p.id}</span>
                                                                <span className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1.5">
                                                                    <img src={catMeta.icon} alt="" className="w-3.5 h-3.5 object-contain" />
                                                                    {catMeta.label}
                                                                </span>
                                                                {p.community ? (
                                                                    <span className="text-xs bg-blue-500/10 border border-blue-500/30 text-blue-300 px-2.5 py-0.5 rounded-full font-bold">
                                                                        קהילה: {p.community.name}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-xs bg-gray-800/80 border border-gray-700 text-gray-400 px-2.5 py-0.5 rounded-full">
                                                                        כללי
                                                                    </span>
                                                                )}
                                                                <h3 className="text-lg font-bold text-white">{p.name}</h3>
                                                            </div>

                                                            {p.description && <p className="text-xs text-gray-400 line-clamp-2 max-w-2xl">{p.description}</p>}

                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-gray-400 pt-1">
                                                                <div>מיקום: {p.address || "סומן במפה"}</div>
                                                                <div>נוצר ב: {new Date(p.createdAt).toLocaleDateString("he-IL")}</div>
                                                                {p.userId ? (
                                                                    <Link
                                                                        href={buildUrl({ showUser: p.userId }, "#seed-explorer")}
                                                                        scroll={false}
                                                                        className="text-yellow-400/90 hover:text-yellow-300 underline underline-offset-4 transition flex items-center flex-wrap gap-1 font-bold"
                                                                    >
                                                                        <span>{p.user?.name || "ללא שם"}</span>
                                                                        {p.user?.email && <span className="text-gray-400 font-normal">({p.user.email})</span>}
                                                                    </Link>
                                                                ) : (
                                                                    <div>ללא שם (אורח)</div>
                                                                )}
                                                                {p.website && (
                                                                    <a href={p.website} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate inline-flex items-center gap-1">
                                                                        <AppIcon name="website" size={12} />
                                                                        <span className="truncate">{p.website}</span>
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col justify-between items-start xl:items-end gap-3 border-t xl:border-t-0 border-gray-800 pt-3 xl:pt-0 shrink-0">
                                                        <div className="flex flex-wrap gap-2">
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-white">{p.allTimeViews}</div>
                                                                <div className="text-[10px] text-gray-400">צפיות</div>
                                                            </div>
                                                            <div className="bg-yellow-500/10 border border-yellow-500/30 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-yellow-400">{p.allTimeSaves}</div>
                                                                <div className="text-[10px] text-yellow-500/80">שמירות</div>
                                                            </div>
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-yellow-200">{p.allTimeShares}</div>
                                                                <div className="text-[10px] text-gray-400">שיתופים</div>
                                                            </div>
                                                            <div className="bg-gray-900 border border-gray-800 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                <div className="text-sm font-black text-blue-400">{p.allTimeClicks}</div>
                                                                <div className="text-[10px] text-gray-400">לאתר</div>
                                                            </div>
                                                            {p.category === "chai" && (
                                                                <>
                                                                    <div className="bg-green-500/10 border border-green-500/30 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                        <div className="text-sm font-black text-green-400">{p.allTimeJoins}</div>
                                                                        <div className="text-[10px] text-green-400/80">השתתפו</div>
                                                                    </div>
                                                                    <div className="bg-yellow-500/10 border border-yellow-500/30 px-2.5 py-1.5 rounded-lg text-center min-w-[58px]">
                                                                        <div className="text-sm font-black text-yellow-300">{p.createdSeeds}</div>
                                                                        <div className="text-[10px] text-yellow-400/80">גרעינים</div>
                                                                    </div>
                                                                </>
                                                            )}
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <Link
                                                                href={`/my-points/analytics?pointId=${p.id}&from=admin`}
                                                                className="bg-yellow-500/15 hover:bg-yellow-500 hover:text-black border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                            >
                                                                <AppIcon name="analytics" size={13} />
                                                                <span>פירוט גרעין</span>
                                                            </Link>
                                                            <Link
                                                                href={`/?point=${p.id}`}
                                                                className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                            >
                                                                <AppIcon name="map" size={13} />
                                                                <span>במפה</span>
                                                            </Link>
                                                            <form action={deletePointAction}>
                                                                <input type="hidden" name="pointId" value={p.id} />
                                                                <button
                                                                    type="submit"
                                                                    className="bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-red-400 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5"
                                                                >
                                                                    <AppIcon name="delete" size={13} />
                                                                    <span>מחיקה</span>
                                                                </button>
                                                            </form>
                                                        </div>
                                                    </div>
                                                </div>

                                                {p.comments && p.comments.length > 0 ? (
                                                    <details className="mt-4 border-t border-gray-800/80 pt-3 group outline-none">
                                                        <summary className="text-xs text-yellow-500 font-bold cursor-pointer hover:text-yellow-400 transition outline-none select-none flex items-center gap-1.5">
                                                            <AppIcon name="comments" size={13} />
                                                            <span>צפה בתגובות ({p.comments.length})</span>
                                                            <span className="text-[10px] opacity-70 group-open:rotate-180 transition-transform">▼</span>
                                                        </summary>
                                                        <div className="mt-3 space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                                                            {p.comments.map((c) => (
                                                                <div key={c.id} className="bg-black/40 p-2.5 rounded-lg border border-gray-800 flex justify-between items-start gap-3 hover:border-gray-700 transition">
                                                                    <div>
                                                                        <div className="text-[11px] text-gray-500 mb-0.5">
                                                                            <strong className="text-gray-300">{c.user?.name || "ללא שם"}</strong> -{" "}
                                                                            {new Date(c.createdAt).toLocaleDateString("he-IL")}{" "}
                                                                            {new Date(c.createdAt).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}
                                                                        </div>
                                                                        <div className="text-sm text-gray-200">{c.content}</div>
                                                                    </div>
                                                                    <form action={deleteCommentAction}>
                                                                        <input type="hidden" name="commentId" value={c.id} />
                                                                        <button
                                                                            type="submit"
                                                                            className="text-red-400 hover:text-red-300 bg-red-950/30 hover:bg-red-900/50 px-2 py-1 rounded-md text-xs transition inline-flex items-center gap-1"
                                                                        >
                                                                            <AppIcon name="delete" size={12} />
                                                                            <span>מחיקה</span>
                                                                        </button>
                                                                    </form>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </details>
                                                ) : (
                                                    <div className="mt-4 border-t border-gray-800/50 pt-3 text-xs text-gray-600 flex items-center gap-1.5">
                                                        <AppIcon name="comments" size={13} />
                                                        <span>אין עדיין תגובות לגרעין זה</span>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* חיפוש וניהול משתמשים — כל המערכת */}
                        <div id="users-section" className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-5">
                                <div>
                                    <h2 className="text-xl font-bold text-yellow-400">
                                        {shouldFetchAllUsers
                                            ? `משתמשים במערכת (${users.length})`
                                            : `משתמשים פעילים בתקופה (${users.length})`}
                                    </h2>
                                    <p className="text-xs text-gray-400 mt-0.5">לחצי על שם משתמש כדי לפתוח כרטיס מידע מלא עליו ועל הגרעינים שלו.</p>
                                </div>

                                <div className="flex bg-black/60 border border-gray-800 rounded-xl p-1 text-xs font-bold">
                                    <Link
                                        href={buildUrl({ userScope: "period" }, "#users-section")}
                                        scroll={false}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            !shouldFetchAllUsers ? "bg-yellow-500 text-black" : "text-gray-400 hover:text-white"
                                        }`}
                                    >
                                        פעילים בתקופה
                                    </Link>
                                    <Link
                                        href={buildUrl({ userScope: "all" }, "#users-section")}
                                        scroll={false}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            shouldFetchAllUsers ? "bg-yellow-500 text-black" : "text-gray-400 hover:text-white"
                                        }`}
                                    >
                                        כל הרשומים ({totalAllTimeUsers})
                                    </Link>
                                </div>
                            </div>

                            <form method="GET" action="/admin#users-section" className="flex flex-col sm:flex-row gap-3 mb-5">
                                <input type="hidden" name="rangeType" value={rangeType} />
                                <input type="hidden" name="offset" value={offset.toString()} />
                                {searchQuery && <input type="hidden" name="q" value={searchQuery} />}
                                {filterCat && <input type="hidden" name="cat" value={filterCat} />}
                                {filterComm && <input type="hidden" name="comm" value={filterComm} />}
                                {sortMode && <input type="hidden" name="sort" value={sortMode} />}
                                <input type="hidden" name="userScope" value="all" />
                                <input
                                    type="text"
                                    name="userQ"
                                    defaultValue={userSearchQuery}
                                    placeholder="חפשי משתמש לפי שם, אימייל או קוד מדינה (למשל IL, US)..."
                                    className="flex-1 bg-black/80 border border-gray-700 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                />
                                <button type="submit" className="bg-yellow-500 text-black px-6 py-3 rounded-xl font-bold text-sm hover:bg-yellow-400 transition">
                                    חיפוש משתמש
                                </button>
                                {userSearchQuery && (
                                    <Link
                                        href={buildUrl({ userQ: "", userScope: "period" }, "#users-section")}
                                        scroll={false}
                                        className="bg-gray-800 text-gray-300 px-5 py-3 rounded-xl hover:bg-gray-700 transition flex items-center justify-center text-sm border border-gray-700"
                                    >
                                        איפוס
                                    </Link>
                                )}
                            </form>

                            <div className="overflow-x-auto border border-gray-800 rounded-xl">
                                <table className="w-full text-right border-collapse text-sm">
                                    <thead>
                                        <tr className="bg-black/60 border-b border-gray-800 text-yellow-500 text-xs">
                                            <th className="p-4">סטטוס</th>
                                            <th className="p-4">שם ומייל</th>
                                            <th className="p-4 text-center">מדינה</th>
                                            <th className="p-4">פלטפורמה</th>
                                            <th className="p-4 text-center">זמן באתר</th>
                                            <th className="p-4 text-center">גרעינים שיצר</th>
                                            <th className="p-4 text-center">שמירות</th>
                                            <th className="p-4 text-center">פרטים</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="p-8 text-center text-gray-500">
                                                    לא נמצאו משתמשים תואמים.
                                                </td>
                                            </tr>
                                        ) : (
                                            users.map((u) => (
                                                <tr key={u.id} className="border-b border-gray-800/70 hover:bg-white/[0.02]">
                                                    <td className="p-4 whitespace-nowrap">
                                                        {u.updatedAt >= fiveMinutesAgo ? (
                                                            <span className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 text-green-400 px-2.5 py-1 rounded-full text-xs font-bold">
                                                                מחובר
                                                            </span>
                                                        ) : (
                                                            <span className="text-gray-500 text-xs">לא מקוון</span>
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        <Link href={buildUrl({ showUser: u.id }, "#users-section")} scroll={false} className="hover:text-yellow-400 transition block">
                                                            <div className="font-bold text-white flex items-center gap-2">
                                                                <span>{u.name || "ללא שם"}</span>
                                                                {u.isAdmin && (
                                                                    <span className="text-[10px] bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 px-1.5 py-0.5 rounded">
                                                                        מנהל
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {u.email && <div className="text-gray-500 text-[11px]">{u.email}</div>}
                                                        </Link>
                                                    </td>
                                                    <td className="p-4 text-center text-xl">{getFlagEmoji(u.country)}</td>
                                                    <td className="p-4 text-xs">{u.platform === "PWA" ? "אפליקציה" : "אתר"}</td>
                                                    <td className="p-4 text-center text-gray-300 font-mono text-xs">{u.timeSpentMins} דק&apos;</td>
                                                    <td className="p-4 text-center font-bold text-white">{u._count.points}</td>
                                                    <td className="p-4 text-center font-bold text-yellow-400">{u._count.savedPoints}</td>
                                                    <td className="p-4 text-center">
                                                        <Link
                                                            href={buildUrl({ showUser: u.id }, "#users-section")}
                                                            scroll={false}
                                                            className="bg-yellow-500/10 hover:bg-yellow-500 hover:text-black border border-yellow-500/40 text-yellow-400 px-3 py-1 rounded-lg text-xs font-bold transition"
                                                        >
                                                            כרטיס משתמש
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* ================= מודאל כרטיס משתמש ================= */}
            {modalUser && modalUserTotals && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                    <div className="bg-[#141418] border border-yellow-500/50 rounded-2xl w-full max-w-3xl max-h-[88vh] overflow-y-auto shadow-2xl relative p-6 custom-scrollbar space-y-6">
                        <Link
                            href={buildUrl({ showUser: null })}
                            scroll={false}
                            className="sticky top-0 float-left text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-full text-xs font-bold transition z-10"
                        >
                            ✕ סגור
                        </Link>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-gray-800 pb-5">
                            <div className="w-16 h-16 rounded-2xl bg-yellow-500/15 border border-yellow-500/40 flex items-center justify-center text-3xl shrink-0">
                                {modalUser.image ? (
                                    <img src={modalUser.image} alt="" className="w-full h-full object-cover rounded-2xl" />
                                ) : (
                                    getFlagEmoji(modalUser.country)
                                )}
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-2xl font-extrabold text-yellow-400">{modalUser.name || "ללא שם"}</h3>
                                    {modalUser.isAdmin && (
                                        <span className="text-xs bg-yellow-500 text-black px-2 py-0.5 rounded-md font-black">
                                            מנהל מערכת
                                        </span>
                                    )}
                                </div>
                                <p className="text-sm text-gray-300">{modalUser.email}</p>
                                <div className="flex flex-wrap gap-3 text-xs text-gray-400 pt-1">
                                    <span>מדינה: <strong className="text-gray-200">{modalUser.country || "לא ידוע"}</strong></span>
                                    <span>פלטפורמה: <strong className="text-gray-200">{modalUser.platform === "PWA" ? "אפליקציה (PWA)" : "דפדפן (WEB)"}</strong></span>
                                    <span>זמן באתר: <strong className="text-yellow-400">{modalUser.timeSpentMins} דקות</strong></span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                            <div className="bg-black/50 border border-gray-800 p-3 rounded-xl">
                                <div className="text-xl font-black text-white">{modalUser._count.points}</div>
                                <div className="text-[10px] text-gray-400">גרעינים שיצר</div>
                            </div>
                            <div className="bg-black/50 border border-gray-800 p-3 rounded-xl">
                                <div className="text-xl font-black text-yellow-400">{modalUser._count.savedPoints}</div>
                                <div className="text-[10px] text-gray-400">גרעינים ששמר</div>
                            </div>
                            <div className="bg-black/50 border border-gray-800 p-3 rounded-xl">
                                <div className="text-xl font-black text-gray-200">{modalUser._count.viewedPoints}</div>
                                <div className="text-[10px] text-gray-400">גרעינים שצפה</div>
                            </div>
                            <div className="bg-black/50 border border-gray-800 p-3 rounded-xl">
                                <div className="text-xl font-black text-blue-400">{modalUser._count.comments}</div>
                                <div className="text-[10px] text-gray-400">תגובות שכתב</div>
                            </div>
                            <div className="bg-black/50 border border-yellow-500/20 p-3 rounded-xl">
                                <div className="text-xl font-black text-white">{modalUserTotals.views}</div>
                                <div className="text-[10px] text-gray-400">צפיות בגרעיניו</div>
                            </div>
                            <div className="bg-black/50 border border-yellow-500/20 p-3 rounded-xl">
                                <div className="text-xl font-black text-yellow-300">
                                    {modalUserTotals.saves + modalUserTotals.shares + modalUserTotals.clicks + modalUserTotals.joins}
                                </div>
                                <div className="text-[10px] text-gray-400">אינטראקציות עליו</div>
                            </div>
                        </div>

                        {/* רשימת הגרעינים שהעלה המשתמש */}
                        <div>
                            <h4 className="text-base font-bold text-yellow-400 mb-3">
                                גרעינים שהעלה ({modalUser.points.length})
                            </h4>

                            {modalUser.points.length === 0 ? (
                                <p className="text-gray-500 text-sm bg-black/30 p-4 rounded-xl border border-gray-800 text-center">
                                    משתמש זה עדיין לא העלה גרעינים.
                                </p>
                            ) : (
                                <div className="space-y-2.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                    {modalUser.points.map((mp) => (
                                        <div
                                            key={mp.id}
                                            className="bg-black/50 border border-gray-800 p-3.5 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:border-yellow-500/30 transition"
                                        >
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-mono text-gray-500">#{mp.id}</span>
                                                    <span className="font-bold text-white text-sm">{mp.name}</span>
                                                    <span className="text-[11px] bg-gray-800 px-2 py-0.5 rounded text-gray-300">
                                                        {CATEGORY_META[mp.category]?.label || mp.category}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-gray-500 mt-1">
                                                    נוצר ב: {new Date(mp.createdAt).toLocaleDateString("he-IL")}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <Link
                                                    href={`/my-points/analytics?pointId=${mp.id}&from=admin${
                                                        activeCommunity ? `&communityId=${activeCommunity.id}` : ""
                                                    }`}
                                                    className="text-xs bg-yellow-500/15 hover:bg-yellow-500 hover:text-black border border-yellow-500/40 text-yellow-400 px-2.5 py-1.5 rounded-lg font-bold transition inline-flex items-center gap-1.5"
                                                >
                                                    <AppIcon name="analytics" size={12} />
                                                    <span>נתונים</span>
                                                </Link>
                                                <Link
                                                    href={`/?point=${mp.id}`}
                                                    className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 px-2.5 py-1.5 rounded-lg font-bold transition inline-flex items-center gap-1.5"
                                                >
                                                    <AppIcon name="map" size={12} />
                                                    <span>מפה</span>
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-800">
                            <div>
                                <h4 className="text-sm font-bold text-gray-300 mb-2">
                                    שמירות אחרונות ({modalUser.savedPoints.length})
                                </h4>
                                {modalUser.savedPoints.length === 0 ? (
                                    <p className="text-xs text-gray-500 bg-black/30 p-3 rounded-xl">אין גרעינים שמורים.</p>
                                ) : (
                                    <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                                        {modalUser.savedPoints.map((sp) => (
                                            <div key={sp.id} className="bg-black/40 border border-gray-800/80 px-3 py-2 rounded-lg flex justify-between items-center text-xs">
                                                <span className="text-gray-200 truncate">{sp.point.name}</span>
                                                <Link href={`/?point=${sp.point.id}`} className="text-yellow-400 hover:underline shrink-0 mr-2">
                                                    צפה
                                                </Link>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <h4 className="text-sm font-bold text-gray-300 mb-2">
                                    תגובות אחרונות ({modalUser.comments.length})
                                </h4>
                                {modalUser.comments.length === 0 ? (
                                    <p className="text-xs text-gray-500 bg-black/30 p-3 rounded-xl">לא כתב תגובות עדיין.</p>
                                ) : (
                                    <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                                        {modalUser.comments.map((cm) => (
                                            <div key={cm.id} className="bg-black/40 border border-gray-800/80 px-3 py-2 rounded-lg text-xs">
                                                <div className="text-[10px] text-yellow-400/80 font-bold truncate">על: {cm.point.name}</div>
                                                <div className="text-gray-300 truncate">{cm.content}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style
                dangerouslySetInnerHTML={{
                    __html: `
                .custom-scrollbar::-webkit-scrollbar { height: 6px; width: 6px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0,0,0,0.3); border-radius: 4px; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(251,191,36,0.3); border-radius: 4px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(251,191,36,0.6); }
            `,
                }}
            />
        </div>
    );
}