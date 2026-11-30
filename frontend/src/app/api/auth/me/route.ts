
import { NextResponse } from "next/server";
import { getCurrentBusiness } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentBusiness();

  if (!session) {
    return NextResponse.json(
      { error: "Not authenticated." },
      { status: 401 }
    );
  }

  return NextResponse.json(session);
}
