import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";

function getSigningSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PASSWORD ||
    "fallback-reset-secret"
  );
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!email || !code || newPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "Enter your email, the 6-digit code, and a new password of at least 6 characters.",
        },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const rawCookie = cookieStore.get("pwd_reset_challenge")?.value;

    if (!rawCookie) {
      return NextResponse.json(
        {
          error:
            "Reset session expired or not found. Request a new 6-digit code.",
        },
        { status: 400 }
      );
    }

    let parsedCookie: { data?: string; sig?: string } = {};
    try {
      parsedCookie = JSON.parse(rawCookie);
    } catch {
      return NextResponse.json(
        { error: "Invalid reset session." },
        { status: 400 }
      );
    }

    if (
      !parsedCookie.data ||
      !parsedCookie.sig ||
      !safeEqualHex(signPayload(parsedCookie.data), parsedCookie.sig)
    ) {
      return NextResponse.json(
        { error: "Invalid reset session signature." },
        { status: 400 }
      );
    }

    const challenge = JSON.parse(parsedCookie.data) as {
      userId: string;
      email: string;
      codeHash: string;
      expiresAt: number;
    };

    if (Date.now() > challenge.expiresAt) {
      return NextResponse.json(
        { error: "This reset code has expired. Please request a new one." },
        { status: 400 }
      );
    }

    if (challenge.email !== email) {
      return NextResponse.json(
        { error: "Email does not match the reset request." },
        { status: 400 }
      );
    }

    const expectedCodeHash = signPayload(`${email}:${code}`);
    if (!safeEqualHex(expectedCodeHash, challenge.codeHash)) {
      return NextResponse.json(
        { error: "Incorrect 6-digit verification code." },
        { status: 400 }
      );
    }

    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(challenge.userId, {
        password: newPassword,
        email_confirm: true,
      });

    if (updateError) {
      console.error("Supabase password update error:", updateError);
      return NextResponse.json(
        { error: updateError.message || "Failed to update password." },
        { status: 500 }
      );
    }

    const response = NextResponse.json(
      {
        ok: true,
        message: "Password updated successfully! You can now sign in.",
      },
      { status: 200 }
    );

    response.cookies.set("pwd_reset_challenge", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (err) {
    console.error("Reset password route error:", err);
    return NextResponse.json(
      { error: "Unexpected error resetting password." },
      { status: 500 }
    );
  }
}
