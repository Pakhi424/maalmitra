
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().max(500).optional(),
});

export async function GET() {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    const data = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.businessId, session.business.businessId));

    return NextResponse.json({ suppliers: data });
  } catch (error) {
    console.error("Supplier fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to retrieve suppliers." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    const parsed = supplierSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid supplier details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [supplier] = await db
      .insert(suppliers)
      .values({
        businessId: session.business.businessId,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
      })
      .returning();

    return NextResponse.json(
      { message: "Supplier added successfully.", supplier },
      { status: 201 }
    );
  } catch (error) {
    console.error("Supplier creation failed:", error);
    return NextResponse.json(
      { error: "Unable to add supplier." },
      { status: 500 }
    );
  }
}
