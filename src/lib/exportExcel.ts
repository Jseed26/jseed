import * as XLSX from "xlsx";

type AnalyticsExportInput = {
    title: string;
    totals: {
        views: number;
        saves: number;
        shares: number;
        clicks: number;
        joins: number;
        createdSeeds: number;
    };
    engagementScore: number;
    chartData: { dateStr: string; views: number; interactions: number; total: number }[];
    countries: { country: string; count: number; percent: number }[];
    points: {
        id: number;
        name: string;
        category: string;
        address?: string | null;
        views: number;
        saves: number;
        shares: number;
        clicks: number;
        joins: number;
        createdSeeds: number;
    }[];
};

export type AdminExcelExportInput = {
    scopeTitle: string;
    dateRangeLabel: string;
    overview: {
        usersCount: number;
        seedsCount: number;
        views: number;
        saves: number;
        shares: number;
        clicks: number;
        joins: number;
        onlineNow: number;
        visitorsInRange: number;
        avgSessionMins: string;
        interactionsInRange: number;
    };
    categories: {
        label: string;
        pointsCount: number;
        uniqueUsers: number;
        views: number;
        saves: number;
        clicks: number;
    }[];
    countries: { country: string; count: number }[];
    points: {
        id: number;
        name: string;
        category: string;
        communityName: string;
        address: string;
        creatorName: string;
        creatorEmail: string;
        createdAt: string;
        views: number;
        saves: number;
        shares: number;
        clicks: number;
        joins: number;
        createdSeeds: number;
    }[];
    users: {
        name: string;
        email: string;
        country: string;
        platform: string;
        timeSpentMins: number;
        pointsCount: number;
        savedPointsCount: number;
    }[];
};

const CATEGORY_HE: Record<string, string> = {
    leaf: "קהילה",
    star: "רוח",
    triangle: "מורשת",
    circle: "עסקים",
    chai: "יוזמות",
};

export function exportAnalyticsToExcel(input: AnalyticsExportInput) {
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };

    // גיליון 1: סיכום כללי
    const summaryRows = [
        { מדד: "דוח עבור", ערך: input.title },
        { מדד: "תאריך הפקה", ערך: new Date().toLocaleDateString("he-IL") },
        { מדד: "צפיות", ערך: input.totals.views },
        { מדד: "שמירות", ערך: input.totals.saves },
        { מדד: "שיתופים", ערך: input.totals.shares },
        { מדד: "כניסות לאתר", ערך: input.totals.clicks },
        { מדד: "השתתפויות", ערך: input.totals.joins },
        { מדד: "יצרו גרעין", ערך: input.totals.createdSeeds },
        { מדד: "ציון עומק מעורבות (מתוך 100)", ערך: input.engagementScore },
    ];
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 28 }, { wch: 26 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, "סיכום");

    // גיליון 2: פעילות 30 יום
    const dailyRows = input.chartData.map((d) => ({
        תאריך: d.dateStr,
        צפיות: d.views,
        אינטראקציות: d.interactions,
        סהכ: d.total,
    }));
    const dailySheet = XLSX.utils.json_to_sheet(dailyRows);
    dailySheet["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, dailySheet, "פעילות 30 יום");

    // גיליון 3: מדינות
    const countryRows =
        input.countries.length > 0
            ? input.countries.map((c) => ({
                  מדינה: c.country,
                  כמות: c.count,
                  אחוז: `${c.percent}%`,
              }))
            : [{ מדינה: "אין נתונים", כמות: 0, אחוז: "0%" }];
    const countrySheet = XLSX.utils.json_to_sheet(countryRows);
    countrySheet["!cols"] = [{ wch: 16 }, { wch: 12 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, countrySheet, "מדינות");

    // גיליון 4: פירוט גרעינים
    const pointsRows = input.points.map((p) => ({
        מזהה: p.id,
        "שם הגרעין": p.name,
        קטגוריה: CATEGORY_HE[p.category] || p.category,
        כתובת: p.address || "-",
        צפיות: p.views,
        שמירות: p.saves,
        שיתופים: p.shares,
        "כניסות לאתר": p.clicks,
        השתתפויות: p.joins,
        "תתי-גרעינים": p.createdSeeds,
    }));
    const pointsSheet = XLSX.utils.json_to_sheet(pointsRows);
    pointsSheet["!cols"] = [
        { wch: 8 },
        { wch: 28 },
        { wch: 12 },
        { wch: 24 },
        { wch: 10 },
        { wch: 10 },
        { wch: 10 },
        { wch: 14 },
        { wch: 12 },
        { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, pointsSheet, "פירוט גרעינים");

    const safeName = input.title.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 30) || "report";
    const dateTag = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `JSeed_${safeName}_${dateTag}.xlsx`);
}

export function exportAdminDashboardToExcel(input: AdminExcelExportInput) {
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };

    // גיליון 1: סיכום כללי
    const summaryRows = [
        { מדד: "דוח עבור", ערך: input.scopeTitle },
        { מדד: "טווח תאריכים", ערך: input.dateRangeLabel },
        { מדד: "תאריך הפקה", ערך: new Date().toLocaleDateString("he-IL") },
        { מדד: "חברים / משתמשים (כל הזמנים)", ערך: input.overview.usersCount },
        { מדד: "סה״כ גרעינים (כל הזמנים)", ערך: input.overview.seedsCount },
        { מדד: "צפיות (כל הזמנים)", ערך: input.overview.views },
        { מדד: "שמירות (כל הזמנים)", ערך: input.overview.saves },
        { מדד: "שיתופים (כל הזמנים)", ערך: input.overview.shares },
        { מדד: "כניסות לאתר (כל הזמנים)", ערך: input.overview.clicks },
        { מדד: "השתתפויות (כל הזמנים)", ערך: input.overview.joins },
        { מדד: "מחוברים כעת (Live)", ערך: input.overview.onlineNow },
        { מדד: "מבקרים בטווח הנבחר", ערך: input.overview.visitorsInRange },
        { מדד: "ממוצע שהות (דקות)", ערך: input.overview.avgSessionMins },
        { מדד: "אינטראקציות בטווח הנבחר", ערך: input.overview.interactionsInRange },
    ];
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 30 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, "סיכום");

    // גיליון 2: קטגוריות
    const catRows = input.categories.map((c) => ({
        קטגוריה: c.label,
        "גרעינים בטווח": c.pointsCount,
        "משתמשים ייחודיים": c.uniqueUsers,
        צפיות: c.views,
        שמירות: c.saves,
        קליקים: c.clicks,
    }));
    const catSheet = XLSX.utils.json_to_sheet(catRows);
    catSheet["!cols"] = [{ wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, catSheet, "קטגוריות");

    // גיליון 3: מדינות
    const countryRows =
        input.countries.length > 0
            ? input.countries.map((c) => ({ מדינה: c.country, פעילויות: c.count }))
            : [{ מדינה: "אין נתונים", פעילויות: 0 }];
    const countrySheet = XLSX.utils.json_to_sheet(countryRows);
    countrySheet["!cols"] = [{ wch: 16 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, countrySheet, "מדינות");

    // גיליון 4: גרעינים
    const pointsRows =
        input.points.length > 0
            ? input.points.map((p) => ({
                  מזהה: p.id,
                  "שם הגרעין": p.name,
                  קטגוריה: CATEGORY_HE[p.category] || p.category,
                  קהילה: p.communityName,
                  כתובת: p.address,
                  "הועלה ע״י": p.creatorName,
                  "מייל מעלה": p.creatorEmail,
                  "תאריך יצירה": p.createdAt,
                  צפיות: p.views,
                  שמירות: p.saves,
                  שיתופים: p.shares,
                  "כניסות לאתר": p.clicks,
                  השתתפויות: p.joins,
                  "תתי-גרעינים": p.createdSeeds,
              }))
            : [{ מזהה: "-", "שם הגרעין": "אין גרעינים" }];
    const pointsSheet = XLSX.utils.json_to_sheet(pointsRows);
    pointsSheet["!cols"] = [
        { wch: 8 },
        { wch: 26 },
        { wch: 12 },
        { wch: 18 },
        { wch: 24 },
        { wch: 18 },
        { wch: 24 },
        { wch: 14 },
        { wch: 10 },
        { wch: 10 },
        { wch: 10 },
        { wch: 13 },
        { wch: 12 },
        { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, pointsSheet, "גרעינים");

    // גיליון 5: משתמשים
    const usersRows =
        input.users.length > 0
            ? input.users.map((u) => ({
                  שם: u.name,
                  מייל: u.email,
                  מדינה: u.country,
                  פלטפורמה: u.platform,
                  "זמן באתר (דק׳)": u.timeSpentMins,
                  "גרעינים שיצר": u.pointsCount,
                  שמירות: u.savedPointsCount,
              }))
            : [{ שם: "אין משתמשים" }];
    const usersSheet = XLSX.utils.json_to_sheet(usersRows);
    usersSheet["!cols"] = [
        { wch: 20 },
        { wch: 28 },
        { wch: 10 },
        { wch: 12 },
        { wch: 16 },
        { wch: 14 },
        { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, usersSheet, "משתמשים");

    const safeName = input.scopeTitle.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 30) || "admin";
    const dateTag = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `JSeed_${safeName}_${dateTag}.xlsx`);
}