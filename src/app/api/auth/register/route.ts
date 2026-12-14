import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const country =
      typeof body.country === "string" && body.country.trim()
        ? body.country.trim()
        : null;
    const phone =
      typeof body.phone === "string" && body.phone.trim()
        ? body.phone.trim()
        : null;

    if (!fullName || !email || password.length < 6) {
      return NextResponse.json(
        {
          error:
            "Provide your full name, a valid email address, and a password of at least 6 characters.",
        },
        { status: 400 }
      );
    }

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          country,
          phone,
        },
        redirectTo: `${siteUrl}/portal?verified=1`,
      },
    });

    if (error) {
      const msg = error.message || "Unable to create account.";
      if (msg.toLowerCase().includes("already been registered")) {
        return NextResponse.json(
          {
            error:
              "An account with this email already exists. Please sign in instead.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const actionLink = data?.properties?.action_link;
    if (!actionLink) {
      return NextResponse.json(
        { error: "Could not generate verification link." },
        { status: 500 }
      );
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json(
        { error: "RESEND_API_KEY is missing in .env.local." },
        { status: 500 }
      );
    }

    const resend = new Resend(resendApiKey);
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      "DHL Express Portal <onboarding@resend.dev>";

    const { error: mailError } = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: "Verify your DHL Customer Portal account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e5e5e5;">
          <div style="background: #FFCC00; padding: 18px 24px; border-bottom: 4px solid #D40511;">
            <strong style="font-size: 20px; color: #D40511; letter-spacing: -0.5px;">DHL EXPRESS</strong>
          </div>
          <div style="padding: 24px; color: #171717; line-height: 1.5;">
            <h2 style="margin-top: 0; font-size: 18px;">Verify your email address</h2>
            <p>Hello ${fullName},</p>
            <p>Thank you for registering for the Customer Shipment Portal. Confirm your email address below to activate your account and receive automated shipment updates:</p>
            <p style="margin: 24px 0;">
              <a href="${actionLink}" style="background: #D40511; color: #ffffff; text-decoration: none; padding: 12px 22px; font-weight: bold; border-radius: 3px; display: inline-block;">
                Verify Email Address
              </a>
            </p>
            <p style="font-size: 12px; color: #525252;">
              If the button does not work, copy and paste this link into your browser:<br />
              <span style="word-break: break-all;">${actionLink}</span>
            </p>
          </div>
        </div>
      `,
    });

    if (mailError) {
      console.error("Resend verification email error:", mailError);
      return NextResponse.json(
        {
          error:
            mailError.message ||
            "Account created, but failed to send verification email via Resend.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "Account created! Check your email inbox (and spam folder) to verify your address before signing in.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register route error:", err);
    return NextResponse.json(
      { error: "Unexpected error during registration." },
      { status: 500 }
    );
  }
}
