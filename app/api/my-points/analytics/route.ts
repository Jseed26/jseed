import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/lib/auth/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    const session = await auth();

    if (!session?.user?.id) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentUserId = session.user.id;
    const { searchParams } = new URL(req.url);
    const requestedPointId = searchParams.get("pointId");
    const numericPointId =
        requestedPointId && requestedPointId !== "ALL" && !Number.isNaN(Number(requestedPointId))
            ? Number(requestedPointId)
            : null;

    try {
        const currentUser = await prisma.user.findUnique({
            where: { id: currentUserId },
            select: { isAdmin: true },
        });
        const isAdmin = Boolean(currentUser?.isAdmin);

        const managedMemberships = await prisma.communityMember.findMany({
            where: { userId: currentUserId, role: "ADMIN" },
            select: { communityId: true },
        });
        const managedCommunityIds = managedMemberships.map((m) => m.communityId);

        let userPoints: { id: number; name: string; category: string }[] = [];

        if (numericPointId) {
            const targetPoint = await prisma.point.findUnique({
                where: { id: numericPointId },
                select: { id: true, name: true, category: true, userId: true, communityId: true },
            });

            const canInspectPoint =
                targetPoint &&
                (isAdmin ||
                    targetPoint.userId === currentUserId ||
                    (targetPoint.communityId != null && managedCommunityIds.includes(targetPoint.communityId)));

            if (canInspectPoint) {
                if (targetPoint.userId === currentUserId) {
                    userPoints = await prisma.point.findMany({
                        where: { userId: currentUserId },
                        select: { id: true, name: true, category: true },
                    });
                } else {
                    userPoints = [{ id: targetPoint.id, name: targetPoint.name, category: targetPoint.category }];
                }
            }
        } else {
            userPoints = await prisma.point.findMany({
                where: { userId: currentUserId },
                select: { id: true, name: true, category: true },
            });
        }

        if (userPoints.length === 0) {
            return Response.json({
                logs: [],
                pointStats: [],
                userPoints: [],
                benchmarkPoints: [],
            });
        }

        const pointIds = userPoints.map((p) => p.id);
        const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

        const logs = await prisma.pointActionLog.findMany({
            where: {
                pointId: { in: pointIds },
                createdAt: { gte: oneYearAgo },
            },
            orderBy: { createdAt: "asc" },
        });

        const rawPointStats = await prisma.point.findMany({
            where: { id: { in: pointIds } },
            include: {
                _count: { select: { viewedBy: true, savedBy: true } },
                analytics: true,
            },
            orderBy: { createdAt: "desc" },
        });

        const allSystemPoints = await prisma.point.findMany({
            select: {
                id: true,
                name: true,
                userId: true,
                category: true,
                parentId: true,
                latitude: true,
                longitude: true,
                createdAt: true,
                linkClicks: true,
                _count: { select: { viewedBy: true, savedBy: true } },
                analytics: {
                    select: { views: true, clicks: true, shares: true, joins: true },
                },
            },
        });

        const pointStats = rawPointStats.map((p) => {
            const cleanName = (p.name || "").trim().toLowerCase();
            const createdSeeds = allSystemPoints.filter(
                (other) =>
                    other.id !== p.id &&
                    other.category === "chai" &&
                    (other.parentId === p.id ||
                        (cleanName !== "" && (other.name || "").trim().toLowerCase() === cleanName))
            ).length;

            return {
                ...p,
                createdSeeds,
            };
        });

        const nonSupportPoints = allSystemPoints.filter((p) => p.category !== "chai_support");

        const benchmarkPoints = nonSupportPoints.map((p) => {
            const views = Math.max(p.analytics?.views || 0, p._count.viewedBy || 0);
            const saves = p._count.savedBy || 0;
            const interactions =
                saves +
                (p.analytics?.shares || 0) +
                (p.analytics?.clicks || p.linkClicks || 0) +
                (p.analytics?.joins || 0);

            return {
                id: p.id,
                category: p.category,
                latitude: p.latitude,
                longitude: p.longitude,
                views,
                saves,
                interactions,
                isMine: p.userId === currentUserId,
            };
        });

        return Response.json({
            logs,
            pointStats,
            userPoints,
            benchmarkPoints,
        });
    } catch (error) {
        console.error("Failed to fetch user analytics:", error);
        return Response.json({ error: "Failed to fetch analytics" }, { status: 500 });
    }
}