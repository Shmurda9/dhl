import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { sendShipmentNotification } from "@/lib/email";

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

function isMissingColumnError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "PGRST204" ||
    err.code === "42703" ||
    Boolean(err.message && err.message.includes("schema cache"))
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing shipment ID" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const { status, progress_percent, current_location, description } = body;

  const fullUpdate: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof status === "string" && status.trim()) {
    fullUpdate.status = status.trim();
  }
  if (typeof progress_percent === "number") {
    fullUpdate.progress_percent = progress_percent;
  }
  if (typeof current_location === "string" && current_location.trim()) {
    fullUpdate.current_location = current_location.trim();
  }

  // Try full update first; if optional columns aren't in schema, retry with core columns
  let { data: shipment, error: updateError } = await supabaseAdmin
    .from("shipments")
    .update(fullUpdate)
    .eq("id", id)
    .select()
    .single();

  if (updateError && isMissingColumnError(updateError)) {
    const coreUpdate: Record<string, unknown> = {};
    if (typeof status === "string" && status.trim()) {
      coreUpdate.status = status.trim();
    }
    if (typeof current_location === "string" && current_location.trim()) {
      coreUpdate.current_location = current_location.trim();
    }

    if (Object.keys(coreUpdate).length > 0) {
      const retry = await supabaseAdmin
        .from("shipments")
        .update(coreUpdate)
        .eq("id", id)
        .select()
        .single();

      shipment = retry.data;
      updateError = retry.error;
    }
  }

  if (updateError || !shipment) {
    return NextResponse.json(
      { error: updateError?.message || "Failed to update shipment" },
      { status: 500 }
    );
  }

  const checkpointLocation =
    (typeof current_location === "string" && current_location.trim()) ||
    shipment.current_location ||
    shipment.origin;

  const checkpointNote =
    (typeof description === "string" && description.trim()) ||
    `Status updated to ${shipment.status}`;

  const { error: eventError } = await supabaseAdmin
    .from("shipment_events")
    .insert({
      shipment_id: shipment.id,
      status: shipment.status,
      location: checkpointLocation,
      note: checkpointNote,
    });

  if (eventError) {
    console.error("Failed to insert shipment_event on PATCH:", eventError);
  }

  const recipient = shipment.customer_email || shipment.recipient_email;
  const recipientName =
    shipment.customer_name ||
    shipment.recipient_name ||
    shipment.sender_name ||
    "Customer";
  const goodsDesc =
    shipment.goods_description || shipment.cargo_description || "Shipment";

  if (recipient) {
    try {
      await sendShipmentNotification({
        to: recipient,
        customerName: recipientName,
        trackingCode: shipment.tracking_code,
        goodsDescription: goodsDesc,
        eventType: shipment.status,
        location: checkpointLocation,
        note: checkpointNote,
      });
    } catch (err) {
      console.error("Error sending status notification email:", err);
    }
  }

  return NextResponse.json({ shipment }, { status: 200 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing shipment ID" }, { status: 400 });
  }

  await supabaseAdmin.from("shipment_events").delete().eq("shipment_id", id);

  const { error } = await supabaseAdmin
    .from("shipments")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true }, { status: 200 });
}
