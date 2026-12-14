import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const rawSession = cookieStore.get("customer_session")?.value;

  if (!rawSession) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let session: {
    id?: string;
    email?: string;
    fullName?: string;
  } = {};

  try {
    session = JSON.parse(rawSession);
  } catch {
    return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  }

  const customerEmail = String(session.email || "").trim().toLowerCase();
  if (!customerEmail) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const filterCode = String(searchParams.get("code") || "")
    .trim()
    .toUpperCase();

  const { data: rows, error } = await supabaseAdmin
    .from("shipments")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("Portal shipments lookup error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const matches = (rows || []).filter((row: Record<string, unknown>) => {
    const rowEmails = [
      row.recipient_email,
      row.customer_email,
      row.sender_email,
      row.email,
    ]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toLowerCase());

    const matchesUserId =
      typeof session.id === "string" &&
      session.id.length > 0 &&
      typeof row.user_id === "string" &&
      row.user_id === session.id;

    const belongsToCustomer = rowEmails.includes(customerEmail) || matchesUserId;
    if (!belongsToCustomer) return false;

    if (!filterCode) return true;

    const rowCode = String(
      row.tracking_code ?? row.waybill_number ?? row.code ?? ""
    )
      .trim()
      .toUpperCase();

    return rowCode.includes(filterCode);
  });

  return NextResponse.json(
    {
      user: {
        email: customerEmail,
        fullName: session.fullName || customerEmail.split("@")[0],
      },
      shipments: matches,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
