"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppIcon from "@/src/components/AppIcon";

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
    description?: string | null;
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
    const router = useRouter();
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

    // Edit Modal State
    const [editingCommunity, setEditingCommunity] = useState<CommunityItem | null>(null);
    const [editName, setEditName] = useState("");
    const [editNameEn, setEditNameEn] = useState("");
    const [editDescription, setEditDescription] = useState("");
    const [editIsPublic, setEditIsPublic] = useState(true);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Delete Confirmation Modal State
    const [deletingCommunity, setDeletingCommunity] = useState<CommunityItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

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
                router.refresh();
            }
        } catch {
            setError("שגיאת תקשורת");
        } finally {
            setSubmitting(false);
        }
    }

    function openEditModal(comm: CommunityItem) {
        setEditingCommunity(comm);
        setEditName(comm.name);
        setEditNameEn(comm.name_en || "");
        setEditDescription(comm.description || "");
        setEditIsPublic(comm.isPublic);
        setEditError(null);
    }

    async function handleSaveEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editingCommunity || !editName.trim() || isSavingEdit) return;

        setIsSavingEdit(true);
        setEditError(null);

        try {
            const res = await fetch(`/api/communities/${editingCommunity.id}`, {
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
                setEditingCommunity(null);
                await loadCommunities();
                router.refresh();
            }
        } catch {
            setEditError("שגיאת תקשורת");
        } finally {
            setIsSavingEdit(false);
        }
    }

    async function handleConfirmDelete() {
        if (!deletingCommunity || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(null);

        try {
            const res = await fetch(`/api/communities/${deletingCommunity.id}`, {
                method: "DELETE",
            });

            const data = await res.json();
            if (!res.ok) {
                setDeleteError(data.error || "שגיאה במחיקת הקהילה");
            } else {
                setDeletingCommunity(null);
                await loadCommunities();
                router.refresh();
            }
        } catch {
            setDeleteError("שגיאת תקשורת");
        } finally {
            setIsDeleting(false);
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
                <h2 className="text-xl font-bold text-yellow-400">ניהול קהילות וקודי גישה</h2>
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
                        {submitting ? "יוצר..." : "+ צור קהילה"}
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
                                <div className="min-w-0">
                                    <h3 className="text-base font-extrabold text-white flex flex-wrap items-center gap-2">
                                        <span>{comm.name}</span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 font-normal">
                                            {comm.isPublic ? "גלויה" : "פרטית"}
                                        </span>
                                    </h3>
                                    {comm.name_en && <p className="text-xs text-gray-500">{comm.name_en}</p>}
                                    {comm.description && (
                                        <p className="text-xs text-gray-400 mt-1 line-clamp-2">{comm.description}</p>
                                    )}
                                </div>
                                <div className="flex flex-col items-end gap-2 shrink-0">
                                    <div className="text-[11px] text-gray-400 flex items-center gap-2.5">
                                        <span className="inline-flex items-center gap-1">
                                            <AppIcon name="users" size={12} className="text-gray-400" />
                                            {comm.membersCount}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <AppIcon name="seed" size={12} className="text-yellow-400" />
                                            {comm.pointsCount}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(comm)}
                                            className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 px-2.5 py-1 rounded-lg text-[11px] font-bold transition inline-flex items-center gap-1"
                                            title="ערוך קהילה"
                                        >
                                            <AppIcon name="edit" size={12} />
                                            <span>ערוך</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDeletingCommunity(comm);
                                                setDeleteError(null);
                                            }}
                                            className="bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-red-400 px-2.5 py-1 rounded-lg text-[11px] font-bold transition inline-flex items-center gap-1"
                                            title="מחק קהילה"
                                        >
                                            <AppIcon name="delete" size={12} />
                                            <span>מחק</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {comm.inviteCodes && comm.inviteCodes.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-gray-800/80">
                                    {comm.inviteCodes.map((ic) => {
                                        const meta = ROLE_LABELS[ic.role] || {
                                            label: ic.role,
                                            color: "text-gray-300 border-gray-700 bg-gray-800",
                                        };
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
                                                        {isCopied ? "הועתק" : "העתק"}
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

            {/* מודאל עריכת קהילה */}
            {editingCommunity && (
                <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#141418] border border-yellow-500/40 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-800 pb-3">
                            <h3 className="text-lg font-bold text-yellow-400">עריכת קהילה</h3>
                            <button
                                type="button"
                                onClick={() => setEditingCommunity(null)}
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
                                    onClick={() => setEditingCommunity(null)}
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
            {deletingCommunity && (
                <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#141418] border border-red-800/60 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-center">
                        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
                            <AppIcon name="delete" size={22} className="text-red-400" />
                        </div>

                        <div className="space-y-1.5">
                            <h3 className="text-lg font-extrabold text-white">
                                למחוק את קהילת &quot;{deletingCommunity.name}&quot;?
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
                                onClick={() => setDeletingCommunity(null)}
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