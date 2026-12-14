import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Enter both your email address and password." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: "Supabase environment variables are missing." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      const msg = error?.message || "Invalid email or password.";
      if (msg.toLowerCase().includes("email not confirmed")) {
        return NextResponse.json(
          {
            error:
              "Your email is not verified yet. Please click the verification link sent to your inbox.",
          },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!data.user.email_confirmed_at) {
      return NextResponse.json(
        {
          error:
            "Please verify your email address from the link sent to your inbox before signing in.",
        },
        { status: 403 }
      );
    }

    const fullName =
      (data.user.user_metadata?.full_name as string | undefined) ||
      email.split("@")[0];
    const country =
      (data.user.user_metadata?.country as string | null | undefined) || null;
    const phone =
      (data.user.user_metadata?.phone as string | null | undefined) || null;

    const sessionPayload = {
      id: data.user.id,
      email: data.user.email,
      fullName,
      country,
      phone,
    };

    const response = NextResponse.json(
      {
        ok: true,
        user: sessionPayload,
      },
      { status: 200 }
    );

    response.cookies.set("customer_session", JSON.stringify(sessionPayload), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json(
      { error: "Unexpected error while signing in." },
      { status: 500 }
    );
  }
}
