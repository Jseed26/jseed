"use client";

import { useState } from "react";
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
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    function handleCopy(code: string) {
        navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 1800);
    }

    return (
        <div className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <h2 className="text-xl font-bold text-yellow-400 flex items-center gap-2">
                        <span>🏘️ {community.name}</span>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300 font-normal">
                            {community.isPublic ? "🌐 גלויה לכולם" : "🔒 פרטית לחברים"}
                        </span>
                    </h2>
                    {community.name_en && <p className="text-xs text-gray-500 mt-0.5">{community.name_en}</p>}
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-300">
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl">
                        👥 <strong className="text-white">{community.membersCount}</strong> חברים
                    </span>
                    <span className="bg-black/50 border border-gray-800 px-3 py-1.5 rounded-xl">
                        🌱 <strong className="text-yellow-400">{community.pointsCount}</strong> גרעינים
                    </span>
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
                                        {isCopied ? "✓ הועתק" : "העתק"}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="text-xs text-gray-500">לא מוגדרים קודי גישה פעילים לקהילה זו.</p>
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
        const reportText = `📊 דוח שקיפות והשפעה — קהילת ${communityName} ב-JSeed\n👁️ צפיות: ${totals.views}\n⭐ שמירות: ${totals.saves}\n📤 שיתופים: ${totals.shares}\n🔗 כניסות לאתר: ${totals.clicks}\n🤝 השתתפויות: ${totals.joins}\n🌱 יצרו גרעין: ${totals.createdSeeds}${totalBudget > 0
                ? `\n💰 תקציב מצטבר: ₪${totalBudget.toLocaleString()} (₪${costPerParticipant} לכל אינטראקציה)`
                : ""
            }`;
        if (navigator.share) {
            navigator.share({ title: `דוח JSeed - ${communityName}`, text: reportText }).catch(() => { });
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
                            <h2 className="text-base font-bold text-yellow-400">✨ תובנות חכמות</h2>
                            <p className="text-xs text-gray-400">סיכום שבועי לקהילת {communityName} · שאלה חופשית</p>
                        </div>
                        <button
                            type="button"
                            onClick={generateInsight}
                            disabled={isLoadingInsight}
                            className="bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-xl text-xs font-bold transition disabled:opacity-50"
                        >
                            {isLoadingInsight ? "מנתח..." : "✨ הפק תובנה"}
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
                            <h2 className="text-base font-bold text-yellow-400">💰 עלות מול השפעה</h2>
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
                        <h2 className="text-base font-bold text-yellow-400">🌐 הרשת העולמית</h2>
                        <p className="text-xs text-gray-400 mt-0.5">מקרו · מפת העולם היהודי</p>
                    </div>

                    <div className="relative h-28 bg-black/60 border border-gray-800/80 rounded-2xl overflow-hidden flex items-center justify-center">
                        <div className="grid grid-cols-12 gap-2.5 opacity-85 px-4">
                            {Array.from({ length: 36 }).map((_, idx) => {
                                const isBright = [2, 5, 7, 13, 14, 15, 19, 20, 26, 27, 31].includes(idx);
                                return (
                                    <span
                                        key={idx}
                                        className={`w-1.5 h-1.5 rounded-full ${isBright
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
                            <h2 className="text-base font-bold text-yellow-400">✡️ מצב העולם היהודי</h2>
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