
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (
    req.headers.get("authorization") !==
    `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );

  const { data: subs, error } = await db
    .from("push_subscriptions")
    .select("user_id,subscription,timezone,last_reminder_date");

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  const now = new Date();
  let sent = 0;
  let failed = 0;

  for (const row of subs ?? []) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: row.timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);

    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";

    const date = `${get("year")}-${get("month")}-${get("day")}`;

    if (
      get("hour") !== "21" ||
      get("minute") !== "30" ||
      row.last_reminder_date === date
    ) {
      continue;
    }

    const payload = Buffer.from(
      JSON.stringify({
        title: "21:30 仰卧起坐提醒",
        body: "该完成今天的 30 个仰卧起坐啦！完成后记得回来打卡。",
        url: "/",
      }),
      "utf-8"
    );

    try {
      await webpush.sendNotification(
        row.subscription,
        payload
      );

      await db
        .from("push_subscriptions")
        .update({ last_reminder_date: date })
        .eq("user_id", row.user_id);

      sent++;
    } catch (e) {
      failed++;

      const status = (e as { statusCode?: number })?.statusCode;

      if (status === 404 || status === 410) {
        await db
          .from("push_subscriptions")
          .delete()
          .eq("user_id", row.user_id);
      }
    }
  }

  return NextResponse.json({
    checked: subs?.length ?? 0,
    sent,
    failed,
  });
}
