"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppIcon from "@/src/components/AppIcon";
import { AdminExcelExportInput, exportAdminDashboardToExcel } from "@/src/lib/exportExcel";

type InviteCode = {
    id: number;
    code: string;
    role: string;
    isActive: boolean;
};

type CommunityCardProps = {
    community: {
        id: number;
        name: string;
        name_en?: string | null;
        description?: string | null;
        isPublic: boolean;
        membersCount: number;
        pointsCount: number;
        inviteCodes: InviteCode[];
    };
};

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
    ADMIN: { label: "מנהל קהילה", color: "text-yellow-400 border-yellow-500/40 bg-yellow-500/10" },
    AUTHORIZED: { label: "מורשה", color: "text-blue-400 border-blue-500/40 bg-blue-500/10" },
    MEMBER: { label: "משתמש / חבר", color: "text-green-400 border-green-500/40 bg-green-500/10" },
};

const CATEGORY_LABELS: Record<string, string> = {
    leaf: "קהילה",
    star: "רוח",
    triangle: "מורשת",
    circle: "עסקים",
    chai: "יוזמות",
};

const QUICK_AI_QUESTIONS = [
    "מה הגרעין הכי מוצלח אצלנו?",
    "איך להגדיל מעורבות השבוע?",
    "איזו קטגוריה כדאי לחזק?",
];

// היטל מפה מדויק: lon [-180..180] -> [0..1000], lat [80..-60] -> [0..480]
function projectToMap(lat: number, lng: number) {
    const clampedLat = Math.max(-58, Math.min(78, lat));
    const clampedLng = Math.max(-180, Math.min(180, lng));
    const x = ((clampedLng + 180) / 360) * 1000;
    const y = ((80 - clampedLat) / 140) * 480;
    return { x, y };
}

export function CommunityCodesCard({ community }: CommunityCardProps) {
    const router = useRouter();
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editName, setEditName] = useState(community.name);
    const [editNameEn, setEditNameEn] = useState(community.name_en || "");
    const [editDescription, setEditDescription] = useState(community.description || "");
    const [editIsPublic, setEditIsPublic] = useState(community.isPublic);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    function handleCopy(code: string) {
        navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 1800);
    }

    function openEditModal() {
        setEditName(community.name);
        setEditNameEn(community.name_en || "");
        setEditDescription(community.description || "");
        setEditIsPublic(community.isPublic);
        setEditError(null);
        setIsEditOpen(true);
    }

    async function handleSaveEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editName.trim() || isSavingEdit) return;

        setIsSavingEdit(true);
        setEditError(null);

        try {
            const res = await fetch(`/api/communities/${community.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: editName.trim(),
                    name_en: editNameEn.trim() || null,
                    description: editDescription.trim() || null,
                    isPublic: editIsPublic,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setEditError(data.error || "שגיאה בעדכון הקהילה");
            } else {
                setIsEditOpen(false);
                router.refresh();
            }
        } catch {
            setEditError("שגיאת תקשורת");
        } finally {
            setIsSavingEdit(false);
        }
    }

    async function handleConfirmDelete() {
        if (isDeleting) return;

        setIsDeleting(true);
        setDeleteError(null);

        try {
            const res = await fetch(`/api/communities/${community.id}`, {
                method: "DELETE",
            });

            const data = await res.json();
            if (!res.ok) {
                setDeleteError(data.error || "שגיאה במחיקת הקהילה");
            } else {
                window.location.href = "/admin";
            }
        } catch {
            setDeleteError("שגיאת תקשורת");
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-yellow-400 flex flex-wrap items-center gap-2">
                        <span>{community.name}</span>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300 font-normal">
                            {community.isPublic ? "גלויה לכולם" : "פרטית לחברים"}
                        </span>
                    </h2>
                    {community.name_en && <p className="text-xs text-gray-500 mt-0.5">{community.name_en}</p>}
                    {community.description && (
                        <p className="text-xs text-gray-400 mt-1">{community.description}</p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-300">
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl">
                        <strong className="text-white">{community.membersCount}</strong> חברים
                    </span>
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl">
                        <strong className="text-yellow-400">{community.pointsCount}</strong> גרעינים
                    </span>
                    <button
                        type="button"
                        onClick={openEditModal}
                        className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 px-3 py-1.5 rounded-xl font-bold transition"
                        title="ערוך פרטי קהילה"
                    >
                        ערוך קהילה
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setDeleteError(null);
                            setIsDeleteOpen(true);
                        }}
                        className="bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-red-400 px-3 py-1.5 rounded-xl font-bold transition"
                        title="מחק קהילה"
                    >
                        מחק קהילה
                    </button>
                </div>
            </div>

            {community.inviteCodes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-gray-800/80">
                    {community.inviteCodes.map((ic) => {
                        const meta = ROLE_LABELS[ic.role] || {
                            label: ic.role,
                            color: "text-gray-300 border-gray-700 bg-gray-800",
                        };
                        const isCopied = copiedCode === ic.code;
                        return (
                            <div
                                key={ic.id}
                                className="flex items-center justify-between bg-black/50 border border-gray-800 px-3.5 py-2.5 rounded-xl text-xs"
                            >
                                <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.color}`}>
                                    {meta.label}
                                </span>
                                <div className="flex items-center gap-2">
                                    <code className="font-mono font-bold text-white tracking-wider">{ic.code}</code>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(ic.code)}
                                        className="text-[11px] bg-gray-800 hover:bg-gray-700 text-yellow-400 px-2.5 py-1 rounded-lg font-bold transition"
                                    >
                                        {isCopied ? "הועתק" : "העתק"}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="text-xs text-gray-500">לא מוגדרים קודי גישה פעילים לקהילה זו.</p>
            )}

            {isEditOpen && (
                <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#141418] border border-yellow-500/40 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-800 pb-3">
                            <h3 className="text-lg font-bold text-yellow-400">עריכת קהילה</h3>
                            <button
                                type="button"
                                onClick={() => setIsEditOpen(false)}
                                className="text-gray-400 hover:text-white text-sm px-2 py-1"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="space-y-3">
                            <div>
                                <label className="block text-xs text-gray-400 mb-1">שם הקהילה בעברית *</label>
                                <input
                                    type="text"
                                    required
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="w-full bg-black/80 border border-gray-700 p-2.5 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-gray-400 mb-1">שם באנגלית</label>
                                <input
                                    type="text"
                                    value={editNameEn}
                                    onChange={(e) => setEditNameEn(e.target.value)}
                                    className="w-full bg-black/80 border border-gray-700 p-2.5 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-gray-400 mb-1">תיאור (אופציונלי)</label>
                                <textarea
                                    rows={3}
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    className="w-full bg-black/80 border border-gray-700 p-2.5 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500 resize-none"
                                />
                            </div>

                            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none pt-1">
                                <input
                                    type="checkbox"
                                    checked={editIsPublic}
                                    onChange={(e) => setEditIsPublic(e.target.checked)}
                                    className="w-4 h-4 accent-yellow-500 rounded"
                                />
                                <span>קהילה גלויה לכולם במפה</span>
                            </label>

                            {editError && <p className="text-xs text-red-400 font-bold">{editError}</p>}

                            <div className="flex gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsEditOpen(false)}
                                    disabled={isSavingEdit}
                                    className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-50"
                                >
                                    ביטול
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingEdit || !editName.trim()}
                                    className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black py-2.5 rounded-xl text-sm font-extrabold transition disabled:opacity-50"
                                >
                                    {isSavingEdit ? "שומר..." : "שמור שינויים"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isDeleteOpen && (
                <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#141418] border border-red-800/60 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-center">
                        <div className="space-y-1.5">
                            <h3 className="text-lg font-extrabold text-white">
                                למחוק את קהילת &quot;{community.name}&quot;?
                            </h3>
                            <p className="text-xs text-gray-400 leading-relaxed">
                                פעולה זו תמחק את הקהילה, את קודי הגישה ואת שיוך החברים אליה.
                                <br />
                                <strong className="text-yellow-400">
                                    כל הגרעינים שהועלו יישארו על המפה כגרעינים כלליים.
                                </strong>
                            </p>
                        </div>

                        {deleteError && <p className="text-xs text-red-400 font-bold">{deleteError}</p>}

                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setIsDeleteOpen(false)}
                                disabled={isDeleting}
                                className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-50"
                            >
                                ביטול
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                                className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-xl text-sm font-extrabold transition disabled:opacity-50"
                            >
                                {isDeleting ? "מוחק..." : "כן, מחק קהילה"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

type CommunityPointBudgetItem = {
    id: number;
    name: string;
    budget: number | null;
};

export type MapHotspot = {
    id: string;
    label: string;
    lat: number;
    lng: number;
    count: number;
    percent: number;
    communityCount: number;
};

type GlobalStatsProps = {
    year: number;
    totalParticipants: number;
    countriesCount: number;
    totalSeeds: number;
    seedsThisYear?: number;
    totalInitiatives: number;
    leadingCategory: string;
    annualGrowthPct: number;
    growthLabel?: string;
    categoryTrends: { category: string; total: number; isTrendingUp: boolean }[];
    mapHotspots?: MapHotspot[];
    mapHotspotsByCategory?: Record<string, MapHotspot[]>;
    categorySeedCounts?: Record<string, number>;
};

type InsightsProps = {
    communityId: number;
    communityName: string;
    totals: {
        views: number;
        saves: number;
        shares: number;
        clicks: number;
        joins: number;
        createdSeeds: number;
    };
    communityPoints: CommunityPointBudgetItem[];
    globalStats: GlobalStatsProps;
};

export function CommunityManagerInsights({
    communityId,
    communityName,
    totals,
    communityPoints,
    globalStats,
}: InsightsProps) {
    // AI State
    const [aiInsight, setAiInsight] = useState("");
    const [aiError, setAiError] = useState<string | null>(null);
    const [isLoadingInsight, setIsLoadingInsight] = useState(false);
    const [aiQuestion, setAiQuestion] = useState("");
    const [aiAnswer, setAiAnswer] = useState("");
    const [askError, setAskError] = useState<string | null>(null);
    const [isAskingAi, setIsAskingAi] = useState(false);

    // Budget / ROI State
    const [pointsState, setPointsState] = useState<CommunityPointBudgetItem[]>(communityPoints);
    const [selectedPointId, setSelectedPointId] = useState<string>(
        communityPoints[0] ? String(communityPoints[0].id) : ""
    );
    const [budgetInput, setBudgetInput] = useState<string>(
        communityPoints[0]?.budget != null ? String(communityPoints[0].budget) : ""
    );
    const [isSavingBudget, setIsSavingBudget] = useState(false);

    // World Map Category Filter & Hotspot Selection
    const [selectedMapCategory, setSelectedMapCategory] = useState<string | null>(null);
    const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);

    const hotspots = selectedMapCategory
        ? globalStats.mapHotspotsByCategory?.[selectedMapCategory] || []
        : globalStats.mapHotspots || [];

    const activeHotspot = hotspots.find((h) => h.id === activeHotspotId) || hotspots[0] || null;
    const maxHotspotCount = Math.max(...hotspots.map((h) => h.count), 1);

    const displayedSeedsTotal = selectedMapCategory
        ? globalStats.categorySeedCounts?.[selectedMapCategory] ??
          hotspots.reduce((sum, h) => sum + h.count, 0)
        : globalStats.totalSeeds;

    // פעולות אמיתיות בלבד (שמירות + שיתופים + כניסות לאתר + השתתפויות)
    const totalBudget = pointsState.reduce((sum, p) => sum + (p.budget || 0), 0);
    const totalInteractions = totals.saves + totals.shares + totals.clicks + totals.joins;
    const costPerParticipant =
        totalBudget > 0 && totalInteractions > 0 ? (totalBudget / totalInteractions).toFixed(1) : "0";
    const costPerView =
        totalBudget > 0 && totals.views > 0 ? (totalBudget / totals.views).toFixed(1) : "0";
    const impactRatioPct =
        totals.views > 0
            ? Math.min(100, Math.round((totalInteractions / totals.views) * 100))
            : 0;

    async function generateInsight() {
        setIsLoadingInsight(true);
        setAiError(null);
        try {
            const res = await fetch("/api/my-points/analytics/ai-insight", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ communityId, forceRefresh: true }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setAiError(data.error || `שגיאה בהפקת התובנה (${res.status})`);
            } else if (data.insight) {
                setAiInsight(data.insight);
            } else {
                setAiError("לא התקבלה תובנה מהשרת. נסי שוב.");
            }
        } catch (e) {
            console.error(e);
            setAiError("שגיאת תקשורת מול שירות ה-AI.");
        } finally {
            setIsLoadingInsight(false);
        }
    }

    async function submitAiQuestion(questionText: string) {
        const cleanQ = questionText.trim();
        if (!cleanQ || isAskingAi) return;
        setIsAskingAi(true);
        setAskError(null);
        try {
            const res = await fetch("/api/my-points/analytics/ai-insight", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ communityId, question: cleanQ }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setAskError(data.error || `שגיאה בקבלת תשובה (${res.status})`);
            } else if (data.answer) {
                setAiAnswer(data.answer);
            } else {
                setAskError("לא התקבלה תשובה מהשרת. נסי שוב.");
            }
        } catch (e) {
            console.error(e);
            setAskError("שגיאת תקשורת מול שירות ה-AI.");
        } finally {
            setIsAskingAi(false);
        }
    }

    async function handleAskAi(e: React.FormEvent) {
        e.preventDefault();
        await submitAiQuestion(aiQuestion);
    }

    function handleSelectBudgetPoint(nextId: string) {
        setSelectedPointId(nextId);
        const found = pointsState.find((p) => String(p.id) === nextId);
        setBudgetInput(found?.budget != null ? String(found.budget) : "");
    }

    async function handleSaveBudget() {
        if (!selectedPointId || isSavingBudget) return;
        setIsSavingBudget(true);
        try {
            const res = await fetch("/api/my-points/analytics/budget", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pointId: Number(selectedPointId), budget: budgetInput }),
            });
            const data = await res.json();
            if (res.ok) {
                setPointsState((prev) =>
                    prev.map((p) =>
                        String(p.id) === selectedPointId ? { ...p, budget: data.budget } : p
                    )
                );
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsSavingBudget(false);
        }
    }

    function handleShareTransparentReport() {
        const reportText = `דוח שקיפות והשפעה — קהילת ${communityName} ב-JSeed\nצפיות: ${totals.views}\nשמירות: ${totals.saves}\nשיתופים: ${totals.shares}\nכניסות לאתר: ${totals.clicks}\nהשתתפויות: ${totals.joins}\nיחס מעורבות: ${impactRatioPct}% (${totalInteractions} פעולות מתוך ${totals.views} צפיות)${
            totalBudget > 0
                ? `\nתקציב מצטבר: ₪${totalBudget.toLocaleString()} (₪${costPerParticipant} לכל פעולה)`
                : ""
        }`;
        if (navigator.share) {
            navigator.share({ title: `דוח JSeed - ${communityName}`, text: reportText }).catch(() => {});
        } else {
            navigator.clipboard.writeText(reportText);
            alert("דוח השקיפות הועתק ללוח!");
        }
    }

    function handleToggleMapCategory(category: string | null) {
        setSelectedMapCategory((prev) => (category !== null && prev === category ? null : category));
        setActiveHotspotId(null);
    }

    return (
        <div className="space-y-6">
            {/* שורה 1: תובנות חכמות (AI) + עלות מול השפעה (ROI) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">תובנות חכמות</h2>
                            <p className="text-xs text-gray-400">ניתוח נתונים לקהילת {communityName} · שאלה חופשית</p>
                        </div>
                        <button
                            type="button"
                            onClick={generateInsight}
                            disabled={isLoadingInsight}
                            className="bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-xl text-xs font-bold transition disabled:opacity-50 shrink-0"
                        >
                            {isLoadingInsight ? "בהמתנה..." : aiInsight ? "רענן תובנה" : "הפק תובנה"}
                        </button>
                    </div>

                    <div className="bg-black/60 border border-gray-800 p-4 rounded-xl text-xs leading-relaxed text-gray-200 flex items-start gap-2.5">
                        <span className="bg-yellow-500 text-black font-black text-[10px] px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                            AI
                        </span>
                        {isLoadingInsight ? (
                            <div className="flex items-center gap-2.5 text-yellow-300 font-medium">
                                <span className="w-3.5 h-3.5 border-2 border-yellow-500/30 border-t-yellow-400 rounded-full animate-spin shrink-0" />
                                <span>הבקשה בהמתנה — מנתח את נתוני הקהילה, עוד רגע תהיה תשובה...</span>
                            </div>
                        ) : (
                            <p className="whitespace-pre-line">
                                {aiInsight ||
                                    "לחצי על 'הפק תובנה' כדי שה-AI ינתח את כלל הגרעינים והמגמות בקהילה וימליץ על הצעד הבא."}
                            </p>
                        )}
                    </div>

                    {aiError && (
                        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-3 py-2 rounded-xl text-xs">
                            {aiError}
                        </div>
                    )}

                    {/* שאלות מהירות בלחיצה */}
                    <div className="flex flex-wrap gap-1.5">
                        {QUICK_AI_QUESTIONS.map((q) => (
                            <button
                                key={q}
                                type="button"
                                disabled={isAskingAi}
                                onClick={() => {
                                    setAiQuestion(q);
                                    submitAiQuestion(q);
                                }}
                                className="text-[11px] bg-black/50 hover:bg-yellow-500/15 border border-gray-800 hover:border-yellow-500/40 text-gray-300 hover:text-yellow-300 px-2.5 py-1 rounded-lg transition disabled:opacity-50"
                            >
                                {q}
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleAskAi} className="space-y-2.5">
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={aiQuestion}
                                onChange={(e) => setAiQuestion(e.target.value)}
                                placeholder="שאלי שאלה חופשית על נתוני הקהילה..."
                                className="flex-1 bg-black/60 border border-gray-800 focus:border-yellow-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                            />
                            <button
                                type="submit"
                                disabled={isAskingAi || !aiQuestion.trim()}
                                className="bg-gray-800 hover:bg-yellow-500 hover:text-black text-yellow-400 px-4 py-2 rounded-xl text-xs font-bold transition disabled:opacity-50"
                            >
                                {isAskingAi ? "בהמתנה..." : "שאל"}
                            </button>
                        </div>

                        {askError && (
                            <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-3 py-2 rounded-xl text-xs">
                                {askError}
                            </div>
                        )}

                        {isAskingAi ? (
                            <div className="bg-yellow-500/5 border border-yellow-500/30 p-3.5 rounded-xl text-xs text-yellow-300 leading-relaxed flex items-center gap-2.5 font-medium">
                                <span className="w-3.5 h-3.5 border-2 border-yellow-500/30 border-t-yellow-400 rounded-full animate-spin shrink-0" />
                                <span>השאלה בהמתנה — מעבד את הנתונים, עוד רגע תהיה תשובה...</span>
                            </div>
                        ) : (
                            aiAnswer && (
                                <div className="bg-yellow-500/5 border border-yellow-500/30 p-3.5 rounded-xl text-xs text-gray-200 leading-relaxed flex items-start gap-2">
                                    <span className="bg-yellow-500 text-black font-black text-[10px] px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                        AI
                                    </span>
                                    <p className="whitespace-pre-line">{aiAnswer}</p>
                                </div>
                            )
                        )}
                    </form>
                </div>

                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">עלות מול השפעה</h2>
                            <p className="text-xs text-gray-400">ROI לתורמים וניהול תקציב הקהילה</p>
                        </div>
                        {pointsState.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                                <select
                                    value={selectedPointId}
                                    onChange={(e) => handleSelectBudgetPoint(e.target.value)}
                                    className="max-w-[130px] bg-black/70 border border-gray-700 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                                >
                                    {pointsState.map((pt) => (
                                        <option key={pt.id} value={pt.id}>
                                            {pt.name}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="number"
                                    min="0"
                                    value={budgetInput}
                                    onChange={(e) => setBudgetInput(e.target.value)}
                                    placeholder="תקציב ₪"
                                    className="w-20 bg-black/70 border border-gray-700 focus:border-yellow-500 rounded-lg px-2 py-1 text-xs text-white outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={handleSaveBudget}
                                    disabled={isSavingBudget}
                                    className="bg-gray-800 hover:bg-gray-700 text-yellow-400 px-2.5 py-1 rounded-lg text-xs font-bold transition"
                                >
                                    {isSavingBudget ? "..." : "שמור"}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="bg-black/60 border border-gray-800 p-3 rounded-xl">
                            <div className="text-lg font-black text-white">₪{totalBudget.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">תקציב / תרומה</div>
                        </div>
                        <div className="bg-black/60 border border-gray-800 p-3 rounded-xl">
                            <div className="text-lg font-black text-yellow-400">₪{costPerParticipant}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">לכל פעולה</div>
                        </div>
                        <div className="bg-black/60 border border-gray-800 p-3 rounded-xl">
                            <div className="text-lg font-black text-yellow-200">₪{costPerView}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">לכל צפייה</div>
                        </div>
                    </div>

                    <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between text-gray-400 gap-2">
                            <span>
                                יחס מעורבות ({totalInteractions.toLocaleString()} פעולות מתוך {totals.views.toLocaleString()} צפיות)
                            </span>
                            <span className="font-mono text-yellow-400 font-bold shrink-0">{impactRatioPct}%</span>
                        </div>
                        <div className="w-full bg-black/60 h-2.5 rounded-full overflow-hidden border border-gray-800">
                            <div
                                className="bg-yellow-500 h-full rounded-full transition-all"
                                style={{ width: `${impactRatioPct}%` }}
                            />
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleShareTransparentReport}
                        className="w-full bg-yellow-500 hover:bg-yellow-400 text-black py-2.5 rounded-xl text-xs font-extrabold transition"
                    >
                        שתף דוח שקוף
                    </button>
                </div>
            </div>

            {/* שורה 2: הרשת העולמית + מצב העולם היהודי */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-gray-800 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">
                                הרשת העולמית
                                {selectedMapCategory && (
                                    <span className="text-white font-normal text-xs mr-2">
                                        · {CATEGORY_LABELS[selectedMapCategory] || selectedMapCategory}
                                    </span>
                                )}
                            </h2>
                            <p className="text-xs text-gray-400 mt-0.5">
                                מקרו · מפת העולם היהודי (לפי מיקום הגרעינים בפועל)
                            </p>
                        </div>
                        {hotspots[0] && (
                            <span className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0">
                                מוקד מוביל: {hotspots[0].label} ({hotspots[0].percent}%)
                            </span>
                        )}
                    </div>

                    {/* מפת עולם אמיתית עם בועות ריכוז */}
                    <div className="relative bg-[#07080b] border border-gray-800/90 rounded-2xl overflow-hidden p-2">
                        <svg
                            viewBox="0 0 1000 480"
                            className="w-full h-44 sm:h-48 block"
                            role="img"
                            aria-label="מפת ריכוז גרעינים בעולם"
                        >
                            {/* קווי רשת עדינים */}
                            <g stroke="#1c202a" strokeWidth="1" strokeDasharray="3 5">
                                <line x1="0" y1="120" x2="1000" y2="120" />
                                <line x1="0" y1="240" x2="1000" y2="240" />
                                <line x1="0" y1="360" x2="1000" y2="360" />
                                <line x1="250" y1="0" x2="250" y2="480" />
                                <line x1="500" y1="0" x2="500" y2="480" />
                                <line x1="750" y1="0" x2="750" y2="480" />
                            </g>

                            {/* יבשות מופשטות בהיטל תואם לקואורדינטות */}
                            <g fill="#191d26" stroke="#2c3342" strokeWidth="1.2" strokeLinejoin="round">
                                <polygon points="39,51 139,34 236,34 278,62 333,96 314,120 294,135 289,154 278,189 272,182 250,171 231,185 233,209 256,202 269,240 283,247 264,240 244,223 208,206 194,192 175,163 156,137 153,106 125,75 83,69 39,69" />
                                <polygon points="361,69 383,69 439,21 375,3 328,14" />
                                <polygon points="283,243 306,233 333,247 361,274 403,295 394,322 383,353 353,391 328,408 311,459 294,453 300,398 303,336 275,291 281,267" />
                                <polygon points="475,147 475,127 494,127 489,110 506,99 522,89 528,79 517,65 542,38 578,31 586,48 561,69 550,72 567,72 578,69 617,48 661,38 667,103 633,117 606,120 581,134 567,144 553,137 542,120 544,141 533,130 522,123 508,130 486,151" />
                                <polygon points="486,103 503,99 503,93 494,75 486,75 489,93" />
                                <polygon points="483,151 528,147 533,161 569,165 590,167 597,189 619,233 642,237 614,281 611,326 592,363 556,394 544,370 533,329 533,291 525,261 506,254 478,257 453,223 464,178" />
                                <polygon points="575,134 600,134 617,130 639,117 667,103 667,38 750,21 861,27 972,48 944,86 889,96 861,130 839,144 839,171 817,199 800,233 786,267 772,219 744,199 717,247 700,206 672,189 656,185 639,175 664,199 647,219 622,230 597,173 595,167 599,159 600,149 575,147" />
                                <polygon points="817,350 839,333 864,315 894,312 925,363 917,401 889,405 867,384 819,391" />
                            </g>

                            {/* מוקדי ריכוז גרעינים אמיתיים */}
                            {hotspots.map((spot) => {
                                const { x, y } = projectToMap(spot.lat, spot.lng);
                                const ratio = spot.count / maxHotspotCount;
                                const radius = 6 + ratio * 14;
                                const isSelected = activeHotspot?.id === spot.id;
                                const hasCommunitySeeds = spot.communityCount > 0;

                                return (
                                    <g
                                        key={spot.id}
                                        className="cursor-pointer"
                                        onMouseEnter={() => setActiveHotspotId(spot.id)}
                                        onClick={() => setActiveHotspotId(spot.id)}
                                    >
                                        <circle
                                            cx={x}
                                            cy={y}
                                            r={radius + (isSelected ? 10 : 6)}
                                            fill="#fbbf24"
                                            fillOpacity={isSelected ? 0.25 : 0.14}
                                        />
                                        <circle
                                            cx={x}
                                            cy={y}
                                            r={radius}
                                            fill="#fbbf24"
                                            fillOpacity={isSelected ? 0.95 : 0.78}
                                            stroke={hasCommunitySeeds ? "#ffffff" : "#fef08a"}
                                            strokeWidth={isSelected ? 2.5 : hasCommunitySeeds ? 1.8 : 1}
                                        />
                                        {radius >= 11 && (
                                            <text
                                                x={x}
                                                y={y + 4}
                                                textAnchor="middle"
                                                fontSize="11"
                                                fontWeight="900"
                                                fill="#070709"
                                                pointerEvents="none"
                                            >
                                                {spot.count}
                                            </text>
                                        )}
                                    </g>
                                );
                            })}
                        </svg>

                        {/* פס פירוט למוקד הנבחר */}
                        <div className="mt-1 px-2.5 py-2 bg-black/70 border border-gray-800/80 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                            {activeHotspot ? (
                                <>
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0" />
                                        <span className="font-bold text-white">{activeHotspot.label}</span>
                                        <span className="text-yellow-400 font-bold">
                                            {activeHotspot.count.toLocaleString()} גרעינים ({activeHotspot.percent}%)
                                        </span>
                                    </div>
                                    {activeHotspot.communityCount > 0 && (
                                        <span className="text-[11px] text-gray-300">
                                            מתוכם <strong className="text-white">{activeHotspot.communityCount}</strong> של {communityName}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <span className="text-gray-500">
                                    {selectedMapCategory
                                        ? `אין עדיין גרעינים עם מיקום בקטגוריית ${CATEGORY_LABELS[selectedMapCategory] || selectedMapCategory}.`
                                        : "אין עדיין גרעינים עם מיקום במפה."}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* רשימת מוקדי הריכוז המובילים */}
                    {hotspots.length > 0 && (
                        <div className="space-y-1.5">
                            <div className="text-[11px] text-gray-400 font-bold">
                                איפה יש הכי הרבה גרעינים
                                {selectedMapCategory && (
                                    <span className="text-yellow-400 mr-1">
                                        ({CATEGORY_LABELS[selectedMapCategory] || selectedMapCategory})
                                    </span>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                {hotspots.slice(0, 4).map((spot) => {
                                    const isSelected = activeHotspot?.id === spot.id;
                                    return (
                                        <button
                                            key={spot.id}
                                            type="button"
                                            onClick={() => setActiveHotspotId(spot.id)}
                                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition border ${
                                                isSelected
                                                    ? "bg-yellow-500/10 border-yellow-500/40"
                                                    : "bg-black/40 border-gray-800/70 hover:border-gray-700"
                                            }`}
                                        >
                                            <span className="w-28 text-right font-bold text-gray-200 truncate shrink-0">
                                                {spot.label}
                                            </span>
                                            <div className="flex-1 bg-black/70 h-2 rounded-full overflow-hidden border border-gray-800">
                                                <div
                                                    className="bg-yellow-400 h-full rounded-full transition-all"
                                                    style={{ width: `${Math.max(4, spot.percent)}%` }}
                                                />
                                            </div>
                                            <span className="font-mono text-[11px] text-yellow-400 font-bold shrink-0">
                                                {spot.count} ({spot.percent}%)
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* סינון לפי קטגוריות + מגמות */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-gray-400 font-bold">
                                מגמות פעילות בפלטפורמה (לחצי לסינון המפה)
                            </span>
                            {selectedMapCategory && (
                                <button
                                    type="button"
                                    onClick={() => handleToggleMapCategory(null)}
                                    className="text-yellow-400 hover:underline font-bold"
                                >
                                    הצג הכל
                                </button>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => handleToggleMapCategory(null)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                    selectedMapCategory === null
                                        ? "bg-yellow-500 text-black border-yellow-400 shadow"
                                        : "bg-black/60 border-gray-800 text-gray-300 hover:border-yellow-500/40"
                                }`}
                            >
                                הכל
                            </button>
                            {globalStats.categoryTrends.map((ct) => {
                                const isActive = selectedMapCategory === ct.category;
                                return (
                                    <button
                                        key={ct.category}
                                        type="button"
                                        onClick={() => handleToggleMapCategory(ct.category)}
                                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                            isActive
                                                ? "bg-yellow-500 text-black border-yellow-400 shadow"
                                                : "bg-black/60 border-gray-800 text-yellow-300 hover:border-yellow-500/40"
                                        }`}
                                    >
                                        {CATEGORY_LABELS[ct.category] || ct.category}{" "}
                                        <span className={isActive ? "text-black" : "text-yellow-400"}>
                                            {ct.isTrendingUp ? "↑" : "→"}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="bg-black/60 border border-gray-800 px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs">
                        <span className="text-gray-400">
                            {selectedMapCategory
                                ? `פריסה פעילה · ${CATEGORY_LABELS[selectedMapCategory] || selectedMapCategory}`
                                : "פריסה גלובלית פעילה"}
                        </span>
                        <span className="font-bold text-yellow-400">
                            {displayedSeedsTotal.toLocaleString()} גרעינים ב-{hotspots.length} מוקדים בעולם
                        </span>
                    </div>
                </div>

                {/* מצב העולם היהודי — נתונים מדויקים לשנה הנוכחית */}
                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/25 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">מצב העולם היהודי</h2>
                            <p className="text-xs text-gray-400 mt-0.5">סיכום פעילות עולמית לשנת {globalStats.year}</p>
                        </div>
                        <span className="bg-yellow-500/15 border border-yellow-500/40 text-yellow-400 font-black text-base px-3.5 py-1 rounded-xl">
                            {globalStats.year}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="bg-black/60 border border-gray-800 p-3.5 rounded-xl">
                            <div className="text-xl font-black text-white">
                                {globalStats.totalParticipants.toLocaleString()}
                            </div>
                            <div className="text-[10px] text-gray-400 mt-0.5">אינטראקציות</div>
                        </div>
                        <div className="bg-black/60 border border-gray-800 p-3.5 rounded-xl">
                            <div className="text-xl font-black text-yellow-400">{globalStats.countriesCount}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">מדינות בעולם</div>
                        </div>
                        <div className="bg-black/60 border border-gray-800 p-3.5 rounded-xl">
                            <div className="text-xl font-black text-yellow-200">
                                {globalStats.totalInitiatives.toLocaleString()}
                            </div>
                            <div className="text-[10px] text-gray-400 mt-0.5">יוזמות פעילות</div>
                        </div>
                    </div>

                    <div className="space-y-2 text-xs bg-black/60 border border-gray-800 p-3.5 rounded-xl">
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">גרעינים שנוספו ב-{globalStats.year}</span>
                            <span className="font-bold text-white">
                                {(globalStats.seedsThisYear ?? globalStats.totalSeeds).toLocaleString()}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">הנושא המוביל</span>
                            <span className="font-bold text-yellow-400">
                                {CATEGORY_LABELS[globalStats.leadingCategory] || globalStats.leadingCategory}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">{globalStats.growthLabel || "צמיחה שנתית"}</span>
                            <span className="font-bold text-yellow-300">
                                {globalStats.annualGrowthPct > 0 ? `+${globalStats.annualGrowthPct}%` : `${globalStats.annualGrowthPct}%`}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function AdminExcelExportButton({ data }: { data: AdminExcelExportInput }) {
    return (
        <button
            type="button"
            onClick={() => exportAdminDashboardToExcel(data)}
            className="bg-yellow-500 hover:bg-yellow-400 text-black px-3.5 py-2 rounded-xl text-xs font-extrabold transition shadow-md flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            title="ייצוא נתוני הניהול לקובץ Excel"
        >
            <AppIcon name="excel" size={15} />
            <span>ייצוא לאקסל</span>
        </button>
    );
}