import crypto from "crypto";
import { prisma } from "@/src/lib/prisma";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const normalizedEmail =
            typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

        if (!normalizedEmail) {
            return Response.json({ error: "יש להזין כתובת אימייל" }, { status: 400 });
        }

        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
        });

        // מחזירים הצלחה גם אם המשתמש לא קיים כדי לא לחשוף אילו מיילים רשומים
        if (!user) {
            return Response.json({ success: true });
        }

        const emailUser = process.env.EMAIL_USER?.trim();
        const emailPass = process.env.EMAIL_PASS?.replace(/\s+/g, "");

        if (!emailUser || !emailPass) {
            console.error("Forgot password error: Missing EMAIL_USER or EMAIL_PASS env vars");
            return Response.json(
                { error: "שירות שליחת המיילים אינו מוגדר כרגע בשרת" },
                { status: 500 }
            );
        }

        const token = crypto.randomUUID();
        const expires = new Date(Date.now() + 60 * 60 * 1000); // שעה

        // מחיקת טוקנים קודמים של אותו מייל כדי למנוע התנגשות
        await prisma.passwordResetToken.deleteMany({
            where: { email: normalizedEmail },
        });

        await prisma.passwordResetToken.create({
            data: {
                email: normalizedEmail,
                token,
                expires,
            },
        });

        const baseUrl =
            process.env.NEXTAUTH_URL ||
            process.env.NEXT_PUBLIC_APP_URL ||
            new URL(req.url).origin;
        const resetLink = `${baseUrl.replace(/\/$/, "")}/reset-password?token=${token}`;

        const transporter = nodemailer.createTransport({
            host: "smtp.gmail.com",
            port: 465,
            secure: true,
            auth: {
                user: emailUser,
                pass: emailPass,
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
        });

        const mailOptions = {
            from: `"JSeed" <${emailUser}>`,
            to: normalizedEmail,
            subject: "איפוס סיסמה לאפליקציית JSeed 🌱",
            html: `
                <div dir="rtl" style="font-family: Arial, sans-serif; color: #333; max-width: 500px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; overflow: hidden;">
                    <div style="background-color: #000; padding: 20px; text-align: center;">
                        <h2 style="color: #FFD700; margin: 0;">JSeed</h2>
                    </div>
                    <div style="padding: 30px; background-color: #fff;">
                        <h3 style="margin-top: 0;">שלום,</h3>
                        <p style="font-size: 16px; line-height: 1.5;">התקבלה בקשה לאיפוס הסיסמה שלך באפליקציית JSeed.</p>
                        <p style="font-size: 16px; line-height: 1.5;">כדי לבחור סיסמה חדשה, לחץ על הכפתור למטה:</p>
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="${resetLink}" style="background-color: #FFD700; color: #000; text-decoration: none; padding: 12px 25px; border-radius: 5px; font-weight: bold; font-size: 16px;">אפס סיסמה</a>
                        </div>
                        <p style="font-size: 14px; color: #777;">* הקישור תקף לשעה הקרובה.</p>
                        <p style="font-size: 14px; color: #777;">אם לא ביקשת לאפס את הסיסמה, אפשר להתעלם ממייל זה.</p>
                    </div>
                </div>
            `,
        };

        await transporter.sendMail(mailOptions);

        return Response.json({ success: true });
    } catch (error) {
        console.error("Forgot password error:", error);
        return Response.json({ error: "Failed to send email" }, { status: 500 });
    }
}