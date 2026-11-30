"use client";

import { useState, useEffect, useRef } from "react";
import imageCompression from "browser-image-compression";

type FormState = {
    name: string;
    description: string;
    address: string;
    website: string;
    images: File[];
    existingImages: string[];
    category: string;
    parentId?: number | null;
    communityId?: number | null;
    allowComments: boolean;
};

type Props = {
    mode: "create" | "edit";
    initialData?: Partial<FormState> & {
        lat?: number;
        lng?: number;
        existingImages?: string[];
        parentId?: number | null;
        communityId?: number | null;
    };
    category?: string | null;
    onClose: () => void;
    onSubmit: (data: { form: FormState }) => any;
    onPickLocation?: (currentFormState: FormState) => void;
};

const CATEGORIES = [
    { key: "leaf", label: { he: "קהילה", en: "Community" } },
    { key: "star", label: { he: "רוח", en: "Spirit" } },
    { key: "triangle", label: { he: "מורשת", en: "Legacy" } },
    { key: "circle", label: { he: "עסקים", en: "Business" } },
    { key: "chai", label: { he: "יוזמות", en: "Initiatives" } },
];

const tForm = {
    createTitle: { he: "יצירת גרעין", en: "Create Seed" },
    editTitle: { he: "עריכת גרעין", en: "Edit Seed" },
    namePlaceholder: { he: "שם הגרעין (לדוג: יד ושם...)", en: "Seed Name (e.g., Yad Vashem)" },
    descPlaceholder: { he: "תיאור קצר, או מילות מפתח ל-AI", en: "Short description, or keywords for AI" },
    aiHelperText: { he: "כתוב מילות מפתח ולחץ AI לתיאור מלא", en: "Type keywords and click AI for full text" },
    aiGenerating: { he: "כותב...", en: "Writing..." },
    addressPlaceholder: { he: "כתובת (מדוייקת או עיר)", en: "Address (Exact or City)" },
    pickLocation: { he: "🗺️ סמן מיקום על המפה", en: "🗺️ Pick Location on Map" },
    websitePlaceholder: { he: "קישור לאתר (לדוג: https://...)", en: "Website Link (e.g., https://...)" },
    addImages: { he: "הוספת תמונות", en: "Add Images" },
    processing: { he: "מעבד...", en: "Processing..." },
    compressing: { he: "מכווץ תמונות...", en: "Compressing images..." },
    maxImages: { he: "הגעת למקסימום 3 תמונות", en: "Maximum 3 images reached" },
    imagesCount: { he: "תמונות נוספו (מקסימום 3)", en: "images added (Max 3)" },
    upTo3: { he: "עד 3 תמונות", en: "Up to 3 images" },
    allowComments: { he: "אפשר תגובות על הגרעין", en: "Allow comments" },
    cancel: { he: "ביטול", en: "Cancel" },
    create: { he: "צור", en: "Create" },
    save: { he: "שמור", en: "Save" },
    saving: { he: "שומר...", en: "Saving..." },
    chaiNamePlaceholder: { he: "הצטרף ליוזמה או צור חדשה", en: "Join an initiative or create a new one" },
    addNewInitiative: { he: "הוסף יוזמה חדשה", en: "Add a new initiative" },
    noMatches: { he: "לא נמצאו יוזמות תואמות", en: "No matching initiatives" },
    nameTakenTitle: { he: "השם כבר תפוס!", en: "Name is taken!" },
    nameTakenMsg: { he: "בחר ביוזמה מהרשימה כדי להצטרף אליה", en: "Select the initiative from the list to join it" },
    selectCommunity: { he: "שייך לקהילה:", en: "Assign to community:" },
    pendingNotice: {
        he: "⏳ הגרעין יישלח לאישור מנהל הקהילה לפני שיופיע במפה.",
        en: "⏳ This seed will be sent for community admin approval before appearing on the map.",
    },
    unauthorizedNotice: {
        he: "🔒 רק חברים מורשים בקהילה יכולים ליצור גרעין חדש. ניתן להצטרף לקהילה עם קוד מתפריט היוזמות, או להצטרף ליוזמה קיימת.",
        en: "🔒 Only authorized community members can create a new seed. Join a community with a code from the Initiatives menu, or add to an existing initiative.",
    },
};

export default function PointForm({ mode, initialData, onClose, onSubmit, onPickLocation, category }: Props) {
    const [lang, setLang] = useState<"en" | "he">("he");

    useEffect(() => {
        const savedLang = localStorage.getItem("jseed_lang") as "en" | "he";
        if (savedLang) setLang(savedLang);
    }, []);

    const [form, setForm] = useState<FormState>({
        name: initialData?.name || "",
        description: initialData?.description || "",
        address: initialData?.address || "",
        website: initialData?.website || "",
        images: initialData?.images || [],
        existingImages: initialData?.existingImages || [],
        category: initialData?.category || category || "",
        parentId: initialData?.parentId || null,
        communityId: initialData?.communityId || null,
        allowComments: initialData?.allowComments ?? true,
    });

    const [isCompressing, setIsCompressing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);

    const [chaiInitiatives, setChaiInitiatives] = useState<string[]>([]);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const nameInputRef = useRef<HTMLInputElement>(null);

    const [authorizedCommunities, setAuthorizedCommunities] = useState<{ id: number; name: string; name_en?: string | null }[]>([]);
    const [loadedCommunities, setLoadedCommunities] = useState(false);

    const totalImages = form.existingImages.length + form.images.length;

    useEffect(() => {
        fetch("/api/communities", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (Array.isArray(data)) {
                    const allowed = data.filter((c: any) => c.myRole === "ADMIN" || c.myRole === "AUTHORIZED");
                    setAuthorizedCommunities(allowed);
                    if (allowed.length > 0) {
                        setForm((prev) => ({
                            ...prev,
                            communityId: prev.communityId || allowed[0].id,
                        }));
                    }
                }
            })
            .catch(console.error)
            .finally(() => setLoadedCommunities(true));
    }, []);

    useEffect(() => {
        if (form.category === "chai" && chaiInitiatives.length === 0) {
            fetch("/api/points?category=chai")
                .then(res => res.json())
                .then(data => {
                    if (Array.isArray(data)) {
                        const uniqueNames = Array.from(new Set(data.map((p: any) => p.name)));
                        setChaiInitiatives(uniqueNames as string[]);
                    }
                })
                .catch(console.error);
        }
    }, [form.category]);

    const filteredInitiatives = chaiInitiatives.filter(init =>
        init.toLowerCase().includes(form.name.toLowerCase())
    );

    const isNameTaken = chaiInitiatives.some(init => init.trim().toLowerCase() === form.name.trim().toLowerCase());

    const canCreateStandalone = authorizedCommunities.length > 0;
    const isAddingToExistingChai = form.category === "chai" && (isNameTaken || Boolean(form.parentId));
    const isBlockedFromCreating = mode === "create" && loadedCommunities && !canCreateStandalone && !isAddingToExistingChai;

    async function handleGenerateDescription() {
        if (!form.name.trim()) {
            alert(
                lang === "he"
                    ? "יש להזין קודם את שם הגרעין."
                    : "Please enter the place name first."
            );
            return;
        }

        setIsGeneratingAI(true);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 45000);

        try {
            const res = await fetch("/api/generate-desc", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: form.name,
                    keywords: form.description,
                    category: form.category,
                    lang,
                }),
                signal: controller.signal,
            });

            const data = await res.json();

            if (!res.ok) {
                console.error("AI API error:", res.status, data);
                alert(
                    data.message ||
                    (lang === "he"
                        ? `שגיאה ביצירת התיאור (${res.status}).`
                        : `Description generation failed (${res.status}).`)
                );
                return;
            }

            if (!data.description) {
                console.error("AI returned no description:", data);
                alert(
                    lang === "he"
                        ? "ה-AI לא החזיר תיאור. נסי שוב."
                        : "The AI returned no description. Please try again."
                );
                return;
            }

            setForm(prev => ({
                ...prev,
                description: data.description,
            }));

        } catch (error: any) {
            console.error("Error connecting to AI:", error);
            if (error.name === "AbortError") {
                alert(
                    lang === "he"
                        ? "הבקשה ארכה יותר מדי זמן. נסי שוב."
                        : "The request timed out. Please try again."
                );
            } else {
                alert(
                    lang === "he"
                        ? "לא הצלחנו להתחבר ל-AI. בדקי את השגיאה בטרמינל."
                        : "Could not connect to AI. Check the server logs."
                );
            }
        } finally {
            clearTimeout(timeoutId);
            setIsGeneratingAI(false);
        }
    }

    async function handleSubmit() {
        if (isBlockedFromCreating) {
            alert(tForm.unauthorizedNotice[lang]);
            return;
        }
        if (!form.category) {
            alert(lang === "he" ? "נא לבחור קטגוריה לגרעין." : "Please select a category for the seed.");
            return;
        }
        if (!form.name || form.name.trim() === "") {
            alert(lang === "he" ? "נא להזין שם לגרעין (או לבחור מהרשימה)." : "Please enter a name for the seed.");
            return;
        }

        setIsSubmitting(true);
        try {
            await onSubmit({ form });
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div
            dir={lang === "he" ? "rtl" : "ltr"}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[99999] p-3"
        >
            <div className="bg-gray-900 text-white p-4 rounded-2xl w-full max-w-[390px] max-h-[94vh] overflow-y-auto custom-scrollbar space-y-2.5 shadow-2xl border border-gray-700">

                <div className="flex justify-between items-center">
                    <h2 className="text-lg font-bold text-white">
                        {mode === "create" ? tForm.createTitle[lang] : tForm.editTitle[lang]}
                    </h2>
                </div>

                {/* הודעת הרשאה / המתנה למשתמשים שאינם מורשי קהילה */}
                {mode === "create" && loadedCommunities && !canCreateStandalone && (
                    isAddingToExistingChai ? (
                        <div className="bg-yellow-500/10 border border-yellow-500/40 text-yellow-300 text-xs p-2.5 rounded-xl leading-relaxed">
                            {tForm.pendingNotice[lang]}
                        </div>
                    ) : (
                        <div className="bg-red-500/10 border border-red-500/40 text-red-300 text-xs p-2.5 rounded-xl leading-relaxed">
                            {tForm.unauthorizedNotice[lang]}
                        </div>
                    )
                )}

                {/* בחירת קהילה (אם המשתמש מורשה ביותר מקהילה אחת) */}
                {mode === "create" && authorizedCommunities.length > 1 && (
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-gray-400">
                            {tForm.selectCommunity[lang]}
                        </label>
                        <select
                            value={form.communityId || ""}
                            onChange={(e) => setForm({ ...form, communityId: e.target.value ? Number(e.target.value) : null })}
                            className="w-full bg-gray-800 border border-gray-700 p-2 rounded-xl text-sm text-white focus:outline-none focus:border-yellow-500"
                        >
                            {authorizedCommunities.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {lang === "he" ? c.name : (c.name_en || c.name)}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="grid grid-cols-5 gap-1 bg-gray-800/50 p-1 rounded-xl border border-gray-700">
                    {CATEGORIES.map(cat => (
                        <button
                            key={cat.key}
                            type="button"
                            onClick={() => {
                                setForm({ ...form, category: cat.key });
                                setIsDropdownOpen(false);
                            }}
                            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-lg transition-all ${
                                form.category === cat.key
                                    ? "bg-yellow-500/10 border border-yellow-500/50 scale-105"
                                    : "opacity-50 hover:opacity-100 grayscale hover:grayscale-0 border border-transparent"
                            }`}
                        >
                            <img
                                src={`/icons/categories/${cat.key}/${form.category === cat.key ? 'active' : 'default'}.png`}
                                className="w-5 h-5 object-contain mb-0.5"
                                alt={cat.label[lang]}
                            />
                            <span className={`text-[9px] font-bold text-center leading-tight ${form.category === cat.key ? "text-yellow-500" : "text-gray-400"}`}>
                                {cat.label[lang]}
                            </span>
                        </button>
                    ))}
                </div>

                {form.category === "chai" ? (
                    <div className="relative z-50">
                        <div className="relative z-20 flex items-center w-full bg-gray-800 border border-gray-700 rounded-xl focus-within:border-yellow-500 transition-colors">
                            <input
                                ref={nameInputRef}
                                placeholder={tForm.chaiNamePlaceholder[lang]}
                                className="w-full bg-transparent p-2 text-sm focus:outline-none placeholder-gray-500 text-white"
                                value={form.name}
                                onChange={(e) => {
                                    setForm({ ...form, name: e.target.value });
                                    setIsDropdownOpen(true);
                                }}
                                onClick={() => setIsDropdownOpen(true)}
                            />
                            <button
                                type="button"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className={`p-2 text-gray-400 hover:text-yellow-500 transition-colors flex items-center justify-center border-gray-700 ${lang === 'he' ? 'border-r' : 'border-l'}`}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d={isDropdownOpen ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                                </svg>
                            </button>
                        </div>

                        {isDropdownOpen && (
                            <>
                                <div
                                    className="fixed inset-0 z-10"
                                    onClick={() => setIsDropdownOpen(false)}
                                />

                                <div className="absolute top-full left-0 right-0 mt-1.5 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl z-20 max-h-44 overflow-y-auto custom-scrollbar">
                                    {!isNameTaken ? (
                                        canCreateStandalone && (
                                            <button
                                                type="button"
                                                className={`w-full text-${lang === "he" ? "right" : "left"} p-2.5 text-sm text-yellow-500 font-bold border-b border-gray-700 hover:bg-gray-700 transition-colors truncate`}
                                                onClick={() => {
                                                    setIsDropdownOpen(false);
                                                    nameInputRef.current?.focus();
                                                }}
                                            >
                                                ➕ {form.name.trim() !== "" ? `${tForm.addNewInitiative[lang]}: "${form.name}"` : tForm.addNewInitiative[lang]}
                                            </button>
                                        )
                                    ) : (
                                        <div className={`w-full text-${lang === "he" ? "right" : "left"} p-2.5 border-b border-gray-700 bg-red-500/10`}>
                                            <div className="text-sm text-red-400 font-bold flex items-center gap-2">
                                                <span>⚠️ {tForm.nameTakenTitle[lang]}</span>
                                            </div>
                                            <div className="text-xs text-red-300 mt-0.5">
                                                {tForm.nameTakenMsg[lang]}
                                            </div>
                                        </div>
                                    )}

                                    {filteredInitiatives.length > 0 ? (
                                        filteredInitiatives.map((initName, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                className={`w-full text-${lang === "he" ? "right" : "left"} p-2.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors truncate`}
                                                onClick={() => {
                                                    setForm({ ...form, name: initName });
                                                    setIsDropdownOpen(false);
                                                }}
                                            >
                                                {initName}
                                            </button>
                                        ))
                                    ) : (
                                        <div className="p-2.5 text-sm text-gray-500 text-center">
                                            {tForm.noMatches[lang]}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                ) : (
                    <input
                        placeholder={tForm.namePlaceholder[lang]}
                        className="w-full bg-gray-800 border border-gray-700 p-2 rounded-xl text-sm focus:outline-none focus:border-yellow-500 placeholder-gray-500 text-white transition-colors"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                )}

                <div className="relative w-full">
                    <textarea
                        placeholder={tForm.descPlaceholder[lang]}
                        className="w-full bg-gray-800 border border-gray-700 p-2 pb-9 rounded-xl text-sm focus:outline-none focus:border-yellow-500 resize-none h-20 placeholder-gray-500 text-white transition-colors"
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                    <div className={`absolute bottom-1.5 ${lang === "he" ? "left-1.5" : "right-1.5"} flex items-center gap-2`}>
                        <span className="text-[10px] text-gray-500 hidden sm:block">
                            {tForm.aiHelperText[lang]}
                        </span>
                        <button
                            type="button"
                            onClick={handleGenerateDescription}
                            disabled={isGeneratingAI || isSubmitting}
                            className="bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                            title={tForm.aiHelperText[lang]}
                        >
                            <span>✨</span> {isGeneratingAI ? tForm.aiGenerating[lang] : "AI"}
                        </button>
                    </div>
                </div>

                <div className="flex gap-2">
                    <input
                        placeholder={tForm.addressPlaceholder[lang]}
                        className="w-full bg-gray-800 border border-gray-700 p-2 rounded-xl text-sm focus:outline-none focus:border-yellow-500 placeholder-gray-500 text-white transition-colors flex-1"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />

                    {onPickLocation && (
                        <button
                            type="button"
                            onClick={() => onPickLocation(form)}
                            className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-yellow-500 px-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center shadow-inner"
                            title={tForm.pickLocation[lang]}
                        >
                            {tForm.pickLocation[lang]}
                        </button>
                    )}
                </div>

                <input
                    placeholder={tForm.websitePlaceholder[lang]}
                    className="w-full bg-gray-800 border border-gray-700 p-2 rounded-xl text-sm focus:outline-none focus:border-yellow-500 placeholder-gray-500 text-white transition-colors"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                />

                <div className="w-full bg-gray-800 border border-gray-700 p-2 rounded-xl focus-within:border-yellow-500 transition-colors">
                    <label className={`flex items-center w-full ${isCompressing ? 'cursor-wait opacity-50' : 'cursor-pointer'}`}>
                        <span className="bg-gray-700 text-gray-200 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-gray-600 transition ml-2.5 shrink-0">
                            {isCompressing ? tForm.processing[lang] : tForm.addImages[lang]}
                        </span>

                        <span className="text-xs truncate text-gray-400">
                            {isCompressing
                                ? tForm.compressing[lang]
                                : (totalImages > 0
                                    ? `${totalImages} ${tForm.imagesCount[lang]}`
                                    : tForm.upTo3[lang])
                            }
                        </span>

                        <input
                            type="file"
                            accept="image/*, .heic, .heif, .webp"
                            multiple
                            disabled={isCompressing || isSubmitting}
                            className="hidden"
                            onChange={async (e) => {
                                const newFiles = Array.from(e.target.files || []);
                                const availableSlots = 3 - totalImages;

                                if (availableSlots <= 0) {
                                    alert(tForm.maxImages[lang]);
                                    return;
                                }

                                let filesToAdd = newFiles;
                                if (newFiles.length > availableSlots) {
                                    filesToAdd = newFiles.slice(0, availableSlots);
                                }

                                setIsCompressing(true);

                                try {
                                    const compressedFiles: File[] = [];
                                    const options = { maxSizeMB: 1, maxWidthOrHeight: 1280, useWebWorker: true };

                                    for (const file of filesToAdd) {
                                        const compressedFile = await imageCompression(file, options);
                                        compressedFiles.push(compressedFile);
                                    }

                                    setForm(prev => ({ ...prev, images: [...prev.images, ...compressedFiles] }));
                                } catch (error) {
                                    console.error(error);
                                } finally {
                                    setIsCompressing(false);
                                }
                            }}
                        />
                    </label>

                    {totalImages > 0 && (
                        <div className="flex gap-2.5 overflow-x-auto pt-2 pb-1 mt-2 border-t border-gray-700 custom-scrollbar" dir="ltr">
                            {form.existingImages.map((url, i) => (
                                <div key={`existing-${i}`} className="relative w-12 h-12 shrink-0">
                                    <img src={url} className="w-full h-full object-cover rounded-lg shadow-sm" />
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            const newExisting = [...form.existingImages];
                                            newExisting.splice(i, 1);
                                            setForm({ ...form, existingImages: newExisting });
                                        }}
                                        className="absolute -top-1.5 -right-1.5 bg-red-500 hover:bg-red-400 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] shadow-md transition"
                                    >✕</button>
                                </div>
                            ))}
                            {form.images.map((file, i) => (
                                <div key={`new-${i}`} className="relative w-12 h-12 shrink-0">
                                    <img src={URL.createObjectURL(file)} className="w-full h-full object-cover rounded-lg shadow-sm opacity-90 border border-gray-500" />
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            const newImages = [...form.images];
                                            newImages.splice(i, 1);
                                            setForm({ ...form, images: newImages });
                                        }}
                                        className="absolute -top-1.5 -right-1.5 bg-red-500 hover:bg-red-400 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] shadow-md transition"
                                    >✕</button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* מתג הפעלה/כיבוי של תגובות */}
                <div className="flex items-center justify-between bg-gray-800 border border-gray-700 px-3 py-2 rounded-xl">
                    <span className="text-xs font-bold text-gray-200 flex items-center gap-2">
                        <span>💬</span> {tForm.allowComments[lang]}
                    </span>
                    <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, allowComments: !prev.allowComments }))}
                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${form.allowComments ? "bg-yellow-500" : "bg-gray-600"}`}
                        dir="ltr"
                    >
                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-gray-900 transition-transform ${form.allowComments ? "translate-x-5" : "translate-x-1"}`} />
                    </button>
                </div>

                <div className="flex justify-between items-center pt-1">
                    <button type="button" onClick={onClose} disabled={isCompressing || isSubmitting || isGeneratingAI} className="text-red-400 hover:text-red-300 disabled:opacity-50 text-sm font-bold px-3 py-1 transition-colors">
                        {tForm.cancel[lang]}
                    </button>

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isCompressing || isSubmitting || isGeneratingAI || isBlockedFromCreating}
                        className="bg-yellow-500 hover:bg-yellow-400 text-black px-8 py-2 rounded-xl text-sm font-bold transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isSubmitting ? tForm.saving[lang] : mode === "create" ? tForm.create[lang] : tForm.save[lang]}
                    </button>
                </div>

            </div>
        </div>
    );
}