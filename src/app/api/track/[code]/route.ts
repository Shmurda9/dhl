import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const trackingCode = decodeURIComponent(code || "").trim().toUpperCase();

  if (!trackingCode) {
    return NextResponse.json(
      { error: "Tracking code is required" },
      { status: 400 }
    );
  }

  let shipment: Record<string, unknown> | undefined;

  const { data: directMatch, error: directError } = await supabaseAdmin
    .from("shipments")
    .select("*")
    .ilike("tracking_code", trackingCode)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (directError) {
    console.error("Error querying shipment by tracking_code:", directError);
    return NextResponse.json(
      { error: directError.message },
      { status: 500 }
    );
  }

  if (directMatch) {
    shipment = directMatch as Record<string, unknown>;
  } else {
    const { data: rows, error: listError } = await supabaseAdmin
      .from("shipments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (listError) {
      console.error("Error querying shipments in /api/track/[code]:", listError);
      return NextResponse.json(
        { error: listError.message },
        { status: 500 }
      );
    }

    shipment = (rows || []).find((row: Record<string, unknown>) => {
      const candidate = String(
        row.tracking_code ?? row.waybill_number ?? row.code ?? ""
      )
        .trim()
        .toUpperCase();
      return candidate === trackingCode;
    });
  }

  if (!shipment || typeof shipment.id !== "string") {
    return NextResponse.json(
      { error: `No shipment found for tracking number "${trackingCode}".` },
      { status: 404 }
    );
  }

  const { data: events, error: eventsError } = await supabaseAdmin
    .from("shipment_events")
    .select("*")
    .eq("shipment_id", shipment.id)
    .order("created_at", { ascending: false });

  if (eventsError) {
    console.error("Error querying shipment_events:", eventsError);
  }

  return NextResponse.json(
    {
      shipment: {
        ...shipment,
        shipment_events: events || [],
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
