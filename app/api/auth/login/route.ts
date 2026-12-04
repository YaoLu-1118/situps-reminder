
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    const name = String(username || "").trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(name) ||
        typeof password !== "string" ||
        !password) {
      return NextResponse.json(
        { error: "用户名或密码格式不正确。" },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const { data: profile, error: lookupError } = await admin
      .from("profiles")
      .select("user_id")
      .eq("username", name)
      .maybeSingle();

    if (lookupError || !profile) {
      return NextResponse.json(
        { error: "用户名或密码错误。" },
        { status: 401 }
      );
    }

    const authClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const { data, error } = await authClient.auth.signInWithPassword({
      email: `${name}@situps.invalid`,
      password
    });

    if (error || !data.session) {
      return NextResponse.json(
        { error: "用户名或密码错误。" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token
      }
    });
  } catch {
    return NextResponse.json(
      { error: "登录请求处理失败。" },
      { status: 400 }
    );
  }
}
