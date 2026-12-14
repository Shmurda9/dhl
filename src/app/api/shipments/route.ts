import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { sendShipmentNotification } from "@/lib/email";
import { BRAND } from "@/lib/brand";

function verifySignedToken(token: string | undefined, secret: string): boolean {
  if (!token || !secret) return false;
  const dotIndex = token.lastIndexOf(".");
  if (dotIndex <= 0) return false;

  const value = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(value)
    .digest("hex");

  const sigBuf = Buffer.from(sig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length === 0 || sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return (
    value === "authenticated" && crypto.timingSafeEqual(sigBuf, expectedBuf)
  );
}

async function isAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get("admin_session")?.value;
  if (!raw) return false;

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminPassword && verifySignedToken(raw, adminPassword)) {
    return true;
  }

  return raw === "authenticated";
}

function generateTrackingCode() {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `${BRAND.trackingPrefix}-${randomDigits}`;
}

function firstNonEmptyString(
  source: Record<string, unknown>,
  keys: string[]
): string {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    } else if (typeof val === "number" && Number.isFinite(val)) {
      return String(val);
    }
  }
  return "";
}

// GET all shipments for Admin Dashboard
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
    .from("shipments")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { shipments: data },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

// POST create a new shipment, log initial checkpoint, and email the client
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body is not valid JSON" },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Request body is not valid JSON" },
      { status: 400 }
    );
  }

  const senderName = firstNonEmptyString(body, ["sender_name"]);
  const recipientName = firstNonEmptyString(body, ["recipient_name"]);
  const customerName = firstNonEmptyString(body, [
    "customer_name",
    "recipient_name",
    "sender_name",
  ]);
  const customerEmail = firstNonEmptyString(body, [
    "customer_email",
    "recipient_email",
  ]);
  const goodsDescription = firstNonEmptyString(body, [
    "goods_description",
    "cargo_description",
  ]);
  const origin = firstNonEmptyString(body, ["origin"]);
  const destination = firstNonEmptyString(body, ["destination"]);
  const weight = firstNonEmptyString(body, ["weight"]) || "Standard Parcel";
  const estimatedDelivery =
    firstNonEmptyString(body, ["estimated_delivery"]) || "2–4 Business Days";
  const trackingCode = (
    firstNonEmptyString(body, ["tracking_code"]) || generateTrackingCode()
  ).toUpperCase();

  const missingFields: string[] = [];
  if (!customerName) missingFields.push("customer_name");
  if (!goodsDescription) missingFields.push("goods_description");
  if (!origin) missingFields.push("origin");
  if (!destination) missingFields.push("destination");

  if (missingFields.length > 0) {
    console.error(
      "POST /api/shipments validation failed. Received body keys:",
      Object.keys(body),
      "Missing:",
      missingFields
    );
    return NextResponse.json(
      { error: `Missing required fields: ${missingFields.join(", ")}` },
      { status: 400 }
    );
  }

  const canonicalRow = {
    tracking_code: trackingCode,
    customer_name: customerName,
    customer_email: customerEmail || null,
    goods_description: goodsDescription,
    weight,
    origin,
    destination,
    current_location: origin,
    status: "IN_TRANSIT",
    estimated_delivery: estimatedDelivery,
  };

  const extendedRow: Record<string, unknown> = {
    ...canonicalRow,
    ...(senderName ? { sender_name: senderName } : {}),
    ...(recipientName ? { recipient_name: recipientName } : {}),
    ...(customerEmail ? { recipient_email: customerEmail } : {}),
    cargo_description: goodsDescription,
  };

  // 1. Insert shipment record
  let { data: shipment, error: insertError } = await supabaseAdmin
    .from("shipments")
    .insert(extendedRow)
    .select()
    .single();

  if (
    insertError &&
    (insertError.code === "PGRST204" || insertError.code === "42703")
  ) {
    const retryResult = await supabaseAdmin
      .from("shipments")
      .insert(canonicalRow)
      .select()
      .single();
    shipment = retryResult.data;
    insertError = retryResult.error;
  }

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json(
        { error: `Tracking code ${trackingCode} already exists` },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: insertError.message || "Failed to create shipment" },
      { status: 500 }
    );
  }

  if (!shipment) {
    return NextResponse.json(
      { error: "Failed to create shipment" },
      { status: 500 }
    );
  }

  // 2. Insert first timeline checkpoint (non-fatal)
  const { error: eventError } = await supabaseAdmin
    .from("shipment_events")
    .insert({
      shipment_id: shipment.id,
      status: "IN_TRANSIT",
      location: origin,
      note: "Shipment created and picked up at origin facility.",
    });

  if (eventError) {
    console.error("Failed to insert initial shipment_event:", eventError);
  }

  // 3. Send automated email to customer if provided (non-fatal)
  let emailSent = false;
  if (customerEmail) {
    try {
      const emailResult = await sendShipmentNotification({
        to: customerEmail,
        customerName,
        trackingCode,
        goodsDescription,
        eventType: "CREATED",
        location: origin,
        note: `Estimated delivery: ${shipment.estimated_delivery}`,
      });
      emailSent = Boolean(emailResult?.success);
      if (!emailSent) {
        console.error(
          "Shipment email notification returned unsuccessful:",
          emailResult
        );
      }
    } catch (emailErr) {
      console.error("Error sending shipment email notification:", emailErr);
    }
  }

  return NextResponse.json({ shipment, emailSent }, { status: 201 });
}
