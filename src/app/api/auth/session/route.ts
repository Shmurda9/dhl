import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
const cookieStore = await cookies();
const rawSession = cookieStore.get("customer_session")?.value;

if (!rawSession) {
return NextResponse.json(
{ user: null },
{ status: 200, headers: { "Cache-Control": "no-store" } }
);
}

try {
const parsed = JSON.parse(rawSession) as {
id?: string;
email?: string;
fullName?: string;
country?: string | null;
phone?: string | null;
};

if (!parsed.email) {
  return NextResponse.json(
    { user: null },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

return NextResponse.json(
  {
    user: {
      id: parsed.id,
      email: parsed.email,
      fullName: parsed.fullName || parsed.email.split("@")[0],
      country: parsed.country ?? null,
      phone: parsed.phone ?? null,
    },
  },
  { status: 200, headers: { "Cache-Control": "no-store" } }
);
} catch {
return NextResponse.json(
{ user: null },
{ status: 200, headers: { "Cache-Control": "no-store" } }
);
}
}