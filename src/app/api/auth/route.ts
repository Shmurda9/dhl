import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";

function signAdminSession(value: string, secret: string): string {
  const sig = crypto.createHmac("sha256", secret).update(value).digest("hex");
  return `${value}.${sig}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const password = typeof body.password === "string" ? body.password : "";
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword || !password) {
      return NextResponse.json(
        { error: "Invalid admin password" },
        { status: 401 }
      );
    }

    const inputHash = crypto.createHash("sha256").update(password).digest();
    const expectedHash = crypto
      .createHash("sha256")
      .update(adminPassword)
      .digest();

    if (!crypto.timingSafeEqual(inputHash, expectedHash)) {
      return NextResponse.json(
        { error: "Invalid admin password" },
        { status: 401 }
      );
    }

    const cookieStore = await cookies();
    const token = signAdminSession("authenticated", adminPassword);

    cookieStore.set("admin_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Admin auth error:", err);
    return NextResponse.json(
      { error: "Unexpected error during admin sign-in" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.set("admin_session", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return NextResponse.json({ success: true });
}
