"use client";

import { useEffect, useState } from "react";

type InviteCode = {
    id: number;
    code: string;
    role: "ADMIN" | "AUTHORIZED" | "MEMBER";
    isActive: boolean;
};

type CommunityItem = {
    id: number;
    name: string;
    name_en?: string | null;
    isPublic: boolean;
    membersCount: number;
    pointsCount: number;
    inviteCodes?: InviteCode[];
};

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
    ADMIN: { label: "מנהל קהילה", color: "text-yellow-400 border-yellow-500/40 bg-yellow-500/10" },
    AUTHORIZED: { label: "מורשה", color: "text-blue-400 border-blue-500/40 bg-blue-500/10" },
    MEMBER: { label: "משתמש / חבר", color: "text-green-400 border-green-500/40 bg-green-500/10" },
};

export default function AdminCommunitiesSection() {
    const [communities, setCommunities] = useState<CommunityItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [name, setName] = useState("");
    const [nameEn, setNameEn] = useState("");
    const [isPublic, setIsPublic] = useState(true);
    const [adminCode, setAdminCode] = useState("");
    const [authorizedCode, setAuthorizedCode] = useState("");
    const [memberCode, setMemberCode] = useState("");

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    async function loadCommunities() {
        setLoading(true);
        try {
            const res = await fetch("/api/communities", { cache: "no-store" });
            if (res.ok) {
                const data = await res.json();
                setCommunities(Array.isArray(data) ? data : []);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCommunities();
    }, []);

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim()) return;

        setSubmitting(true);
        setError(null);

        try {
            const res = await fetch("/api/communities", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                    name_en: nameEn.trim() || undefined,
                    isPublic,
                    adminCode: adminCode.trim() || undefined,
                    authorizedCode: authorizedCode.trim() || undefined,
                    memberCode: memberCode.trim() || undefined,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "שגיאה ביצירת הקהילה");
            } else {
                setName("");
                setNameEn("");
                setAdminCode("");
                setAuthorizedCode("");
                setMemberCode("");
                setIsPublic(true);
                await loadCommunities();
            }
        } catch {
            setError("שגיאת תקשורת");
        } finally {
            setSubmitting(false);
        }
    }

    function handleCopy(code: string) {
        navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 1800);
    }

    return (
        <div id="communities-section" className="bg-gradient-to-b from-[#141418] to-[#0c0c0f] border border-yellow-500/30 rounded-2xl p-6 shadow-xl space-y-6">
            <div>
                <h2 className="text-xl font-bold text-yellow-400">🏘️ ניהול קהילות וקודי גישה</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                    צרי קהילה חדשה וקבלי אוטומטית 3 קודי גישה (מנהל, מורשה ומשתמש). אפשר להשאיר את שדות הקודים ריקים לייצור אוטומטי.
                </p>
            </div>

            {/* טופס יצירת קהילה חדשה */}
            <form onSubmit={handleCreate} className="bg-black/50 border border-gray-800 rounded-2xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="שם הקהילה בעברית * (למשל: תיכון גימנסיה)"
                        className="bg-black/80 border border-gray-700 p-2.5 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                    />
                    <input
                        type="text"
                        value={nameEn}
                        onChange={(e) => setNameEn(e.target.value)}
                        placeholder="שם באנגלית (אופציונלי)"
                        className="bg-black/80 border border-gray-700 p-2.5 rounded-xl text-white text-sm focus:outline-none focus:border-yellow-500"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                        type="text"
                        value={adminCode}
                        onChange={(e) => setAdminCode(e.target.value)}
                        placeholder="קוד מנהל (אוטומטי אם ריק)"
                        className="bg-black/80 border border-gray-700 p-2.5 rounded-xl text-yellow-300 text-xs focus:outline-none focus:border-yellow-500"
                    />
                    <input
                        type="text"
                        value={authorizedCode}
                        onChange={(e) => setAuthorizedCode(e.target.value)}
                        placeholder="קוד מורשים (אוטומטי אם ריק)"
                        className="bg-black/80 border border-gray-700 p-2.5 rounded-xl text-blue-300 text-xs focus:outline-none focus:border-yellow-500"
                    />
                    <input
                        type="text"
                        value={memberCode}
                        onChange={(e) => setMemberCode(e.target.value)}
                        placeholder="קוד משתמשים (אוטומטי אם ריק)"
                        className="bg-black/80 border border-gray-700 p-2.5 rounded-xl text-green-300 text-xs focus:outline-none focus:border-yellow-500"
                    />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={isPublic}
                            onChange={(e) => setIsPublic(e.target.checked)}
                            className="w-4 h-4 accent-yellow-500 rounded"
                        />
                        <span>קהילה גלויה לכולם במפה (אם לא מסומן — רק לחברי הקהילה)</span>
                    </label>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="bg-yellow-500 hover:bg-yellow-400 text-black px-6 py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-50 shrink-0"
                    >
                        {submitting ? "יוצר..." : "➕ צור קהילה"}
                    </button>
                </div>

                {error && <p className="text-xs text-red-400 font-bold">{error}</p>}
            </form>

            {/* רשימת הקהילות והקודים */}
            {loading ? (
                <p className="text-sm text-gray-400 text-center py-4">טוען קהילות...</p>
            ) : communities.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">עדיין לא נוצרו קהילות במערכת.</p>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {communities.map((comm) => (
                        <div key={comm.id} className="bg-black/50 border border-gray-800 hover:border-yellow-500/30 rounded-2xl p-4 space-y-3 transition">
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                                        <span>{comm.name}</span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 font-normal">
                                            {comm.isPublic ? "🌐 גלויה" : "🔒 פרטית"}
                                        </span>
                                    </h3>
                                    {comm.name_en && <p className="text-xs text-gray-500">{comm.name_en}</p>}
                                </div>
                                <div className="text-[11px] text-gray-400 flex gap-2 shrink-0">
                                    <span>👥 {comm.membersCount}</span>
                                    <span>🌱 {comm.pointsCount}</span>
                                </div>
                            </div>

                            {comm.inviteCodes && comm.inviteCodes.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-gray-800/80">
                                    {comm.inviteCodes.map((ic) => {
                                        const meta = ROLE_LABELS[ic.role] || { label: ic.role, color: "text-gray-300 border-gray-700 bg-gray-800" };
                                        const isCopied = copiedCode === ic.code;
                                        return (
                                            <div key={ic.id} className="flex items-center justify-between bg-gray-900/70 border border-gray-800 px-3 py-1.5 rounded-xl text-xs">
                                                <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.color}`}>
                                                    {meta.label}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <code className="font-mono font-bold text-white tracking-wider">{ic.code}</code>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(ic.code)}
                                                        className="text-[11px] bg-gray-800 hover:bg-gray-700 text-yellow-400 px-2 py-1 rounded-lg font-bold transition"
                                                    >
                                                        {isCopied ? "✓ הועתק" : "העתק"}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}