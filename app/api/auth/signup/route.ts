
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { username, password, nickname } = await req.json();

    const name = String(username || "").trim().toLowerCase();
    const displayName = String(nickname || "").trim().slice(0, 24);

    if (!/^[a-z0-9_]{3,20}$/.test(name)) {
      return NextResponse.json(
        { error: "用户名需为3-20位，只能包含英文、数字和下划线。" },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "密码至少需要8位。" },
        { status: 400 }
      );
    }

    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const email = `${name}@situps.invalid`;

    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName || name }
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { error: profileError } = await db
      .from("profiles")
      .update({
        username: name,
        display_name: displayName || name
      })
      .eq("user_id", data.user.id);

    if (profileError) {
      console.error("Profile update failed:", profileError);
      await db.auth.admin.deleteUser(data.user.id);
      return NextResponse.json(
        {
          error: "用户资料创建失败",
          detail: profileError.message
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "请求处理失败，请检查输入。" },
      { status: 400 }
    );
  }
}
