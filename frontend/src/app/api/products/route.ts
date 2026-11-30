
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const productSchema = z.object({
  name: z.string().trim().min(2).max(150),
  category: z.string().trim().max(100).optional(),
  unit: z.string().trim().min(1).max(40),
  currentStock: z.number().min(0).default(0),
  minimumStock: z.number().min(0).default(0),
  purchasePrice: z.number().positive().optional(),
});

export async function GET() {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    const data = await db
      .select()
      .from(products)
      .where(eq(products.businessId, session.business.businessId));

    return NextResponse.json({ products: data });
  } catch (error) {
    console.error("Product fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to retrieve inventory." },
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

    const parsed = productSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const [product] = await db
      .insert(products)
      .values({
        businessId: session.business.businessId,
        name: data.name,
        category: data.category || null,
        unit: data.unit,
        currentStock: String(data.currentStock),
        minimumStock: String(data.minimumStock),
        purchasePrice: data.purchasePrice
          ? data.purchasePrice.toFixed(2)
          : null,
      })
      .returning();

    return NextResponse.json(
      { message: "Product added successfully.", product },
      { status: 201 }
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "This product and unit already exist in your inventory." },
        { status: 409 }
      );
    }

    console.error("Product creation failed:", error);
    return NextResponse.json(
      { error: "Unable to add product." },
      { status: 500 }
    );
  }
}
