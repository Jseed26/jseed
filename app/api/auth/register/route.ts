import { prisma } from "@/src/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: Request) {
  const { name, email: rawEmail, password, communityCode } = await req.json();

  if (!rawEmail || !password || !name) {
    return Response.json({ error: "missing data" }, { status: 400 });
  }

  const email = rawEmail.toLowerCase().trim();

  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    return Response.json({ error: "user exists" }, { status: 400 });
  }

  // אם המשתמש נרשם עם קוד קהילה — מוודאים שהקוד תקין לפני יצירת המשתמש
  let validInvite: { communityId: number; role: any } | null = null;
  const trimmedCode = typeof communityCode === "string" ? communityCode.trim() : "";

  if (trimmedCode) {
    const invite = await prisma.communityInviteCode.findFirst({
      where: {
        code: { equals: trimmedCode, mode: "insensitive" },
        isActive: true,
      },
      select: { communityId: true, role: true },
    });

    if (!invite) {
      return Response.json({ error: "invalid_code" }, { status: 400 });
    }
    validInvite = invite;
  }

  const hashed = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashed,
      name: name.trim(),
      ...(validInvite
        ? {
            communityMemberships: {
              create: {
                communityId: validInvite.communityId,
                role: validInvite.role,
              },
            },
          }
        : {}),
    },
  });

  return Response.json({ user });
}