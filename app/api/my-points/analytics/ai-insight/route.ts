import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";

export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentUserId = session.user.id;

    try {
        const currentUser = await prisma.user.findUnique({
            where: { id: currentUserId },
            select: { isAdmin: true },
        });
        const isAdmin = Boolean(currentUser?.isAdmin);

        const { pointId, communityId, question, forceRefresh } = await req.json();
        const numericCommunityId =
            communityId && !Number.isNaN(Number(communityId)) ? Number(communityId) : null;

        let points;
        let scopeLabel = "הגרעינים שלך";

        if (numericCommunityId) {
            if (!isAdmin) {
                const membership = await prisma.communityMember.findFirst({
                    where: {
                        userId: currentUserId,
                        communityId: numericCommunityId,
                        role: "ADMIN",
                    },
                });
                if (!membership) {
                    return NextResponse.json({ error: "אין הרשאה לקהילה זו" }, { status: 403 });
                }
            }

            const community = await prisma.community.findUnique({
                where: { id: numericCommunityId },
                select: { name: true },
            });
            scopeLabel = community ? `קהילת ${community.name}` : "הקהילה";

            points = await prisma.point.findMany({
                where: {
                    communityId: numericCommunityId,
                    category: { not: "chai_support" },
                },
                include: {
                    _count: { select: { viewedBy: true, savedBy: true } },
                    analytics: true,
                },
            });
        } else {
            const isAll = !pointId || pointId === "ALL";
            const numericId = !isAll ? Number(pointId) : null;

            points = await prisma.point.findMany({
                where:
                    isAdmin && numericId
                        ? { id: numericId }
                        : {
                              userId: currentUserId,
                              category: { not: "chai_support" },
                              ...(numericId ? { id: numericId } : {}),
                          },
                include: {
                    _count: { select: { viewedBy: true, savedBy: true } },
                    analytics: true,
                },
            });

            if (
                !isAll &&
                !question &&
                !forceRefresh &&
                points[0]?.analytics?.aiInsight &&
                points[0]?.analytics?.aiInsightAt
            ) {
                const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
                if (new Date(points[0].analytics.aiInsightAt).getTime() > sevenDaysAgo) {
                    return NextResponse.json({
                        insight: points[0].analytics.aiInsight,
                        cached: true,
                    });
                }
            }
        }

        if (!points || points.length === 0) {
            return NextResponse.json(
                question
                    ? { answer: "עדיין אין גרעינים משויכים לקהילה הזו לצורך ניתוח." }
                    : {
                          insight:
                              "עדיין אין גרעינים משויכים לקהילה הזו. לאחר שיועלו גרעינים ראשונים נוכל להפיק תובנות.",
                      }
            );
        }

        const logs = await prisma.pointActionLog.findMany({
            where: { pointId: { in: points.map((p) => p.id) } },
            orderBy: { createdAt: "desc" },
            take: 300,
        });

        const summary = points.map((p) => {
            const views = Math.max(p.analytics?.views || 0, p._count.viewedBy || 0);
            const saves = p._count.savedBy || 0;
            const shares = p.analytics?.shares || 0;
            const clicks = p.analytics?.clicks || p.linkClicks || 0;
            const joins = p.analytics?.joins || 0;
            return {
                name: p.name,
                category: p.category,
                address: p.address || null,
                budget: p.budget ?? null,
                views,
                saves,
                shares,
                clicks,
                joins,
                interactions: saves + shares + clicks + joins,
            };
        });

        const totals = summary.reduce(
            (acc, item) => {
                acc.views += item.views;
                acc.saves += item.saves;
                acc.shares += item.shares;
                acc.clicks += item.clicks;
                acc.joins += item.joins;
                acc.interactions += item.interactions;
                acc.budget += item.budget || 0;
                return acc;
            },
            { views: 0, saves: 0, shares: 0, clicks: 0, joins: 0, interactions: 0, budget: 0 }
        );

        const engagementRatePct =
            totals.views > 0 ? Math.min(100, Math.round((totals.interactions / totals.views) * 100)) : 0;

        const countryMap: Record<string, number> = {};
        logs.forEach((l) => {
            const c = l.country || "IL";
            countryMap[c] = (countryMap[c] || 0) + 1;
        });

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: "חסר מפתח GEMINI_API_KEY בשרת" }, { status: 500 });
        }

        const contextPayload = JSON.stringify({
            scope: scopeLabel,
            seedsCount: summary.length,
            totals: { ...totals, engagementRatePct },
            countries: countryMap,
            seeds: summary,
        });

        const prompt = question
            ? `אתה אנליסט נתונים של פלטפורמת JSeed. ענה בעברית קצרה, מדויקת ומעשית (2-4 משפטים, בלי כוכביות Markdown) על שאלת מנהל ${scopeLabel} בהתבסס רק על הנתונים שלהלן. ציין שמות גרעינים ומספרים אמיתיים מהנתונים.
נתונים: ${contextPayload}
שאלת המנהל: "${question}"`
            : `אתה אנליסט נתונים של פלטפורמת JSeed. כתוב סיכום שבועי קצר וממוקד בעברית (2-3 משפטים, בלי כוכביות Markdown) עבור ${scopeLabel}: ציין את הגרעין או הקטגוריה הבולטים לפי המספרים, ותן המלצה מעשית אחת להגדלת החשיפה או המעורבות.
נתונים: ${contextPayload}`;

        const aiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                }),
            }
        );

        const aiData = await aiRes.json().catch(() => ({}));

        if (!aiRes.ok) {
            console.error("Gemini API error:", aiRes.status, aiData);
            const msg =
                aiRes.status === 429
                    ? "חריגה זמנית ממכסת ה-AI. נסי שוב בעוד דקה."
                    : "שירות ה-AI לא זמין כרגע. נסי שוב בעוד רגע.";
            return NextResponse.json({ error: msg }, { status: 502 });
        }

        const rawText = aiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!rawText) {
            return NextResponse.json(
                { error: "לא התקבלה תשובה מה-AI, נסי שוב בעוד רגע." },
                { status: 502 }
            );
        }

        const cleanText = rawText.replace(/\*\*/g, "").trim();

        if (!numericCommunityId && pointId && pointId !== "ALL" && !question) {
            const numericId = Number(pointId);
            await prisma.pointAnalytics.upsert({
                where: { pointId: numericId },
                update: { aiInsight: cleanText, aiInsightAt: new Date() },
                create: { pointId: numericId, aiInsight: cleanText, aiInsightAt: new Date() },
            });
        }

        return NextResponse.json(question ? { answer: cleanText } : { insight: cleanText });
    } catch (error) {
        console.error("AI Insight Error:", error);
        return NextResponse.json({ error: "שגיאה פנימית בהפקת התובנה" }, { status: 500 });
    }
}