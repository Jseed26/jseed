import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";

export const dynamic = "force-dynamic";

async function canManageCommunity(userId: string, communityId: number) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { isAdmin: true },
    });

    if (user?.isAdmin) return true;

    const membership = await prisma.communityMember.findFirst({
        where: {
            userId,
            communityId,
            role: "ADMIN",
        },
        select: { id: true },
    });

    return Boolean(membership);
}

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const communityId = Number(id);
        if (!communityId || Number.isNaN(communityId)) {
            return Response.json({ error: "מזהה קהילה לא תקין" }, { status: 400 });
        }

        const allowed = await canManageCommunity(session.user.id, communityId);
        if (!allowed) {
            return Response.json({ error: "אין הרשאה לערוך קהילה זו" }, { status: 403 });
        }

        const body = await req.json();
        const name = typeof body.name === "string" ? body.name.trim() : "";
        const name_en =
            typeof body.name_en === "string" && body.name_en.trim() !== ""
                ? body.name_en.trim()
                : null;
        const description =
            typeof body.description === "string" && body.description.trim() !== ""
                ? body.description.trim()
                : null;
        const isPublic = typeof body.isPublic === "boolean" ? body.isPublic : true;

        if (!name) {
            return Response.json({ error: "שם קהילה הוא שדה חובה" }, { status: 400 });
        }

        const updated = await prisma.community.update({
            where: { id: communityId },
            data: {
                name,
                name_en,
                description,
                isPublic,
            },
        });

        return Response.json(updated);
    } catch (error: any) {
        if (error?.code === "P2002") {
            return Response.json(
                { error: "כבר קיימת קהילה אחרת עם השם הזה" },
                { status: 409 }
            );
        }
        if (error?.code === "P2025") {
            return Response.json({ error: "הקהילה לא נמצאה" }, { status: 404 });
        }
        console.error("PATCH /api/communities/[id] error:", error);
        return Response.json({ error: "שגיאה בעדכון הקהילה" }, { status: 500 });
    }
}

export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const communityId = Number(id);
        if (!communityId || Number.isNaN(communityId)) {
            return Response.json({ error: "מזהה קהילה לא תקין" }, { status: 400 });
        }

        const allowed = await canManageCommunity(session.user.id, communityId);
        if (!allowed) {
            return Response.json({ error: "אין הרשאה למחוק קהילה זו" }, { status: 403 });
        }

        await prisma.$transaction([
            // משאיר את כל הגרעינים על המפה כגרעינים כלליים
            prisma.point.updateMany({
                where: { communityId },
                data: { communityId: null },
            }),
            prisma.communityInviteCode.deleteMany({
                where: { communityId },
            }),
            prisma.communityMember.deleteMany({
                where: { communityId },
            }),
            prisma.community.delete({
                where: { id: communityId },
            }),
        ]);

        return Response.json({ success: true });
    } catch (error: any) {
        if (error?.code === "P2025") {
            return Response.json({ error: "הקהילה לא נמצאה" }, { status: 404 });
        }
        console.error("DELETE /api/communities/[id] error:", error);
        return Response.json({ error: "שגיאה במחיקת הקהילה" }, { status: 500 });
    }
}