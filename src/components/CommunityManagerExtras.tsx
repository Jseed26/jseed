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

export function CommunityCodesCard({ community }: CommunityCardProps) {
    const router = useRouter();
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    // Edit Modal State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editName, setEditName] = useState(community.name);
    const [editNameEn, setEditNameEn] = useState(community.name_en || "");
    const [editDescription, setEditDescription] = useState(community.description || "");
    const [editIsPublic, setEditIsPublic] = useState(community.isPublic);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Delete Confirmation Modal State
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
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
                        <AppIcon name="users" size={13} className="text-gray-400" />
                        <strong className="text-white">{community.membersCount}</strong> חברים
                    </span>
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
                        <AppIcon name="seed" size={13} className="text-yellow-400" />
                        <strong className="text-yellow-400">{community.pointsCount}</strong> גרעינים
                    </span>
                    <button
                        type="button"
                        onClick={openEditModal}
                        className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 px-3 py-1.5 rounded-xl font-bold transition inline-flex items-center gap-1.5"
                        title="ערוך פרטי קהילה"
                    >
                        <AppIcon name="edit" size={13} />
                        <span>ערוך קהילה</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setDeleteError(null);
                            setIsDeleteOpen(true);
                        }}
                        className="bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-red-400 px-3 py-1.5 rounded-xl font-bold transition inline-flex items-center gap-1.5"
                        title="מחק קהילה"
                    >
                        <AppIcon name="delete" size={13} />
                        <span>מחק קהילה</span>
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

            {/* מודאל עריכת קהילה */}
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

            {/* מודאל אישור מחיקת קהילה */}
            {isDeleteOpen && (
                <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#141418] border border-red-800/60 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-center">
                        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
                            <AppIcon name="delete" size={22} className="text-red-400" />
                        </div>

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

type GlobalStatsProps = {
    year: number;
    totalParticipants: number;
    countriesCount: number;
    totalSeeds: number;
    totalInitiatives: number;
    leadingCategory: string;
    annualGrowthPct: number;
    categoryTrends: { category: string; total: number; isTrendingUp: boolean }[];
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
    const [isLoadingInsight, setIsLoadingInsight] = useState(false);
    const [aiQuestion, setAiQuestion] = useState("");
    const [aiAnswer, setAiAnswer] = useState("");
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

    const totalBudget = pointsState.reduce((sum, p) => sum + (p.budget || 0), 0);
    const totalInteractions =
        totals.saves + totals.shares + totals.clicks + totals.joins + totals.createdSeeds;
    const costPerParticipant =
        totalBudget > 0 && totalInteractions > 0 ? (totalBudget / totalInteractions).toFixed(1) : "0";
    const costPerView =
        totalBudget > 0 && totals.views > 0 ? (totalBudget / totals.views).toFixed(1) : "0";
    const impactRatioPct =
        totals.views > 0 ? Math.min(100, Math.round((totalInteractions / totals.views) * 100)) : 0;

    async function generateInsight() {
        setIsLoadingInsight(true);
        try {
            const res = await fetch("/api/my-points/analytics/ai-insight", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ communityId, forceRefresh: true }),
            });
            const data = await res.json();
            if (data.insight) setAiInsight(data.insight);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoadingInsight(false);
        }
    }

    async function handleAskAi(e: React.FormEvent) {
        e.preventDefault();
        if (!aiQuestion.trim() || isAskingAi) return;
        setIsAskingAi(true);
        try {
            const res = await fetch("/api/my-points/analytics/ai-insight", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ communityId, question: aiQuestion }),
            });
            const data = await res.json();
            if (data.answer) setAiAnswer(data.answer);
        } catch (e) {
            console.error(e);
        } finally {
            setIsAskingAi(false);
        }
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
        const reportText = `דוח שקיפות והשפעה — קהילת ${communityName} ב-JSeed\nצפיות: ${totals.views}\nשמירות: ${totals.saves}\nשיתופים: ${totals.shares}\nכניסות לאתר: ${totals.clicks}\nהשתתפויות: ${totals.joins}\nיצרו גרעין: ${totals.createdSeeds}${
            totalBudget > 0
                ? `\nתקציב מצטבר: ₪${totalBudget.toLocaleString()} (₪${costPerParticipant} לכל אינטראקציה)`
                : ""
        }`;
        if (navigator.share) {
            navigator.share({ title: `דוח JSeed - ${communityName}`, text: reportText }).catch(() => {});
        } else {
            navigator.clipboard.writeText(reportText);
            alert("דוח השקיפות הועתק ללוח!");
        }
    }

    return (
        <div className="space-y-6">
            {/* שורה 1: תובנות חכמות (AI) + עלות מול השפעה (ROI) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">תובנות חכמות</h2>
                            <p className="text-xs text-gray-400">סיכום שבועי לקהילת {communityName} · שאלה חופשית</p>
                        </div>
                        <button
                            type="button"
                            onClick={generateInsight}
                            disabled={isLoadingInsight}
                            className="bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-xl text-xs font-bold transition disabled:opacity-50"
                        >
                            {isLoadingInsight ? "מנתח..." : "הפק תובנה"}
                        </button>
                    </div>

                    <div className="bg-black/60 border border-gray-800 p-4 rounded-xl text-xs leading-relaxed text-gray-200 flex items-start gap-2.5">
                        <span className="bg-yellow-500 text-black font-black text-[10px] px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                            AI
                        </span>
                        <p>
                            {aiInsight ||
                                "לחצי על 'הפק תובנה' כדי שה-AI ינתח את כלל הגרעינים והמגמות בקהילה וימליץ על הצעד הבא."}
                        </p>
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
                                {isAskingAi ? "..." : "שאל"}
                            </button>
                        </div>

                        {aiAnswer && (
                            <div className="bg-yellow-500/5 border border-yellow-500/30 p-3.5 rounded-xl text-xs text-gray-200 leading-relaxed flex items-start gap-2">
                                <span className="bg-yellow-500 text-black font-black text-[10px] px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                    AI
                                </span>
                                <p>{aiAnswer}</p>
                            </div>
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
                            <div className="text-[10px] text-gray-400 mt-0.5">לכל אינטראקציה</div>
                        </div>
                        <div className="bg-black/60 border border-gray-800 p-3 rounded-xl">
                            <div className="text-lg font-black text-yellow-200">₪{costPerView}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">לכל צפייה</div>
                        </div>
                    </div>

                    <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between text-gray-400">
                            <span>יחס השפעה (אינטראקציות מתוך צפיות)</span>
                            <span className="font-mono text-yellow-400 font-bold">{impactRatioPct}%</span>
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
                    <div>
                        <h2 className="text-base font-bold text-yellow-400">הרשת העולמית</h2>
                        <p className="text-xs text-gray-400 mt-0.5">מקרו · מפת העולם היהודי</p>
                    </div>

                    <div className="relative h-28 bg-black/60 border border-gray-800/80 rounded-2xl overflow-hidden flex items-center justify-center">
                        <div className="grid grid-cols-12 gap-2.5 opacity-85 px-4">
                            {Array.from({ length: 36 }).map((_, idx) => {
                                const isBright = [2, 5, 7, 13, 14, 15, 19, 20, 26, 27, 31].includes(idx);
                                return (
                                    <span
                                        key={idx}
                                        className={`w-1.5 h-1.5 rounded-full ${
                                            isBright
                                                ? "bg-yellow-400 shadow-[0_0_8px_#fbbf24]"
                                                : "bg-yellow-500/25"
                                        }`}
                                    />
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="text-[11px] text-gray-400 font-bold">מגמות פעילות בפלטפורמה</div>
                        <div className="flex flex-wrap gap-2">
                            {globalStats.categoryTrends.map((ct) => (
                                <span
                                    key={ct.category}
                                    className="bg-black/60 border border-gray-800 px-3 py-1 rounded-lg text-xs font-bold text-yellow-300"
                                >
                                    {CATEGORY_LABELS[ct.category] || ct.category}{" "}
                                    <span className="text-yellow-400">{ct.isTrendingUp ? "↑" : "→"}</span>
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="bg-black/60 border border-gray-800 px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs">
                        <span className="text-gray-400">פריסה גלובלית פעילה</span>
                        <span className="font-bold text-yellow-400">
                            {globalStats.totalSeeds.toLocaleString()} גרעינים ב-{globalStats.countriesCount} מדינות
                        </span>
                    </div>
                </div>

                <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/25 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-yellow-400">מצב העולם היהודי</h2>
                            <p className="text-xs text-gray-400 mt-0.5">דוח שנתי מצטבר בפלטפורמה</p>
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
                            <div className="text-[10px] text-gray-400 mt-0.5">מדינות</div>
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
                            <span className="text-gray-400">הנושא המוביל</span>
                            <span className="font-bold text-yellow-400">
                                {CATEGORY_LABELS[globalStats.leadingCategory] || globalStats.leadingCategory}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">צמיחה שנתית</span>
                            <span className="font-bold text-yellow-300">+{globalStats.annualGrowthPct}%</span>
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