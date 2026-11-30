import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return Response.json({ error: "יש להתחבר לפני הזנת קוד קהילה" }, { status: 401 });
        }

        const body = await req.json();
        const rawCode = (body.code || "").trim();

        if (!rawCode) {
            return Response.json({ error: "נא להזין קוד גישה" }, { status: 400 });
        }

        const invite = await prisma.communityInviteCode.findFirst({
            where: {
                code: { equals: rawCode, mode: "insensitive" },
                isActive: true,
            },
            include: {
                community: { select: { id: true, name: true, name_en: true } },
            },
        });

        if (!invite) {
            return Response.json({ error: "קוד גישה שגוי או לא פעיל" }, { status: 404 });
        }

        const membership = await prisma.communityMember.upsert({
            where: {
                userId_communityId: {
                    userId: session.user.id,
                    communityId: invite.communityId,
                },
            },
            update: {
                role: invite.role,
            },
            create: {
                userId: session.user.id,
                communityId: invite.communityId,
                role: invite.role,
            },
        });

        return Response.json({
            success: true,
            community: invite.community,
            role: membership.role,
        });
    } catch (error) {
        console.error("POST /api/communities/join error:", error);
        return Response.json({ error: "שגיאה בהצטרפות לקהילה" }, { status: 500 });
    }
}