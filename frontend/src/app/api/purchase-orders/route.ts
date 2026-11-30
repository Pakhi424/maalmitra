
import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  suppliers,
  products,
  purchaseOrders,
  purchaseOrderItems,
} from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const orderSchema = z.object({
  supplierName: z.string().trim().min(2).max(150),
  productName: z.string().trim().min(2).max(150),
  quantity: z.number().int().positive(),
  unitPrice: z.number().positive(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json(
        { error: "Please log in to create a purchase order." },
        { status: 401 }
      );
    }

    const parsed = orderSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { supplierName, productName, quantity, unitPrice } = parsed.data;
    const businessId = session.business.businessId;

    const result = await db.transaction(async (tx) => {
      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(
          and(
            eq(suppliers.businessId, businessId),
            ilike(suppliers.name, supplierName)
          )
        )
        .limit(1);

      if (!supplier) {
        throw new Error("SUPPLIER_NOT_FOUND");
      }

      const [product] = await tx
        .select()
        .from(products)
        .where(
          and(
            eq(products.businessId, businessId),
            ilike(products.name, productName)
          )
        )
        .limit(1);

      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      const orderNumber = `MM-${Date.now()}`;

      const [order] = await tx
        .insert(purchaseOrders)
        .values({
          businessId,
          orderNumber,
          supplierId: supplier.id,
          status: "pending",
        })
        .returning();

      const [item] = await tx
        .insert(purchaseOrderItems)
        .values({
          orderId: order.id,
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          orderedQuantity: quantity,
          agreedUnitPrice: unitPrice.toFixed(2),
        })
        .returning();

      return { supplier, order, item };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Purchase order created successfully.",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "SUPPLIER_NOT_FOUND") {
      return NextResponse.json(
        { error: "Supplier not found in your business. Add the supplier first." },
        { status: 404 }
      );
    }

    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { error: "Product not found in your inventory. Add the product first." },
        { status: 404 }
      );
    }

    console.error("Purchase order creation failed:", error);

    return NextResponse.json(
      { error: "Unable to create purchase order." },
      { status: 500 }
    );
  }
}
