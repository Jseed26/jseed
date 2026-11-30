import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";
import { CommunityRole } from "@prisma/client";
import crypto from "crypto";

export const dynamic = "force-dynamic";

function generateCode(prefix: string) {
    const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `${prefix}-${rand}`;
}

export async function GET() {
    try {
        const session = await auth();
        const userId = session?.user?.id || null;

        let isSuperAdmin = false;
        if (userId) {
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { isAdmin: true },
            });
            isSuperAdmin = Boolean(user?.isAdmin);
        }

        const communities = await prisma.community.findMany({
            where: isSuperAdmin
                ? {}
                : {
                      OR: [
                          { isPublic: true },
                          ...(userId
                              ? [{ members: { some: { userId } } }]
                              : []),
                      ],
                  },
            include: {
                members: userId
                    ? { where: { userId }, select: { role: true } }
                    : false,
                inviteCodes: isSuperAdmin
                    ? { orderBy: { role: "asc" } }
                    : false,
                points: {
                    where: { category: "chai", parentId: null },
                    select: { id: true, name: true, name_en: true },
                    orderBy: { createdAt: "desc" },
                },
                _count: {
                    select: { members: true, points: true },
                },
            },
            orderBy: { name: "asc" },
        });

        const formatted = communities.map((c: any) => ({
            id: c.id,
            name: c.name,
            name_en: c.name_en,
            description: c.description,
            isPublic: c.isPublic,
            myRole: isSuperAdmin
                ? "ADMIN"
                : c.members?.[0]?.role || null,
            initiatives: c.points || [],
            membersCount: c._count?.members || 0,
            pointsCount: c._count?.points || 0,
            ...(isSuperAdmin ? { inviteCodes: c.inviteCodes } : {}),
        }));

        return Response.json(formatted);
    } catch (error) {
        console.error("GET /api/communities error:", error);
        return Response.json({ error: "Failed to load communities" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { isAdmin: true },
        });

        if (!user?.isAdmin) {
            return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        const body = await req.json();
        const name = (body.name || "").trim();
        const name_en = (body.name_en || "").trim() || null;
        const description = (body.description || "").trim() || null;
        const isPublic = body.isPublic !== false;

        if (!name) {
            return Response.json({ error: "שם קהילה הוא שדה חובה" }, { status: 400 });
        }

        const adminCode = (body.adminCode || "").trim() || generateCode("ADM");
        const authorizedCode = (body.authorizedCode || "").trim() || generateCode("AUTH");
        const memberCode = (body.memberCode || "").trim() || generateCode("MEM");

        const community = await prisma.community.create({
            data: {
                name,
                name_en,
                description,
                isPublic,
                inviteCodes: {
                    create: [
                        { code: adminCode, role: CommunityRole.ADMIN },
                        { code: authorizedCode, role: CommunityRole.AUTHORIZED },
                        { code: memberCode, role: CommunityRole.MEMBER },
                    ],
                },
            },
            include: {
                inviteCodes: true,
            },
        });

        return Response.json(community, { status: 201 });
    } catch (error: any) {
        if (error?.code === "P2002") {
            return Response.json(
                { error: "שם הקהילה או אחד מקודי הגישה כבר קיימים במערכת" },
                { status: 409 }
            );
        }
        console.error("POST /api/communities error:", error);
        return Response.json({ error: "Failed to create community" }, { status: 500 });
    }
}