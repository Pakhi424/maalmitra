
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  purchaseOrders,
  purchaseOrderItems,
  invoices,
  invoiceItems,
} from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const invoiceSchema = z.object({
  orderId: z.string().uuid(),
  invoiceNumber: z.string().max(100).optional(),
  items: z.array(
    z.object({
      orderItemId: z.string().uuid(),
      billedQuantity: z.number().int().min(0),
      billedUnitPrice: z.number().min(0),
    })
  ).min(1),
});

export async function POST(request: Request) {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json(
        { error: "Please log in to record an invoice." },
        { status: 401 }
      );
    }

    const parsed = invoiceSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid invoice details",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { orderId, invoiceNumber, items } = parsed.data;
    const businessId = session.business.businessId;

    const result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.id, orderId),
            eq(purchaseOrders.businessId, businessId)
          )
        )
        .limit(1);

      if (!order) throw new Error("ORDER_NOT_FOUND");

      const itemIds = items.map((item) => item.orderItemId);

      if (new Set(itemIds).size !== itemIds.length) {
        throw new Error("DUPLICATE_ITEMS");
      }

      const validItems = await tx
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.orderId, orderId));

      const validIds = new Set(validItems.map((item) => item.id));

      if (itemIds.some((id) => !validIds.has(id))) {
        throw new Error("INVALID_ORDER_ITEMS");
      }

      const [invoice] = await tx
        .insert(invoices)
        .values({ orderId, invoiceNumber })
        .returning();

      const savedItems = await tx
        .insert(invoiceItems)
        .values(
          items.map((item) => ({
            invoiceId: invoice.id,
            orderItemId: item.orderItemId,
            billedQuantity: item.billedQuantity,
            billedUnitPrice: item.billedUnitPrice.toFixed(2),
          }))
        )
        .returning();

      return { invoice, items: savedItems };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Invoice recorded successfully",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message === "ORDER_NOT_FOUND") {
      return NextResponse.json(
        { error: "Purchase order not found in your business." },
        { status: 404 }
      );
    }

    if (
      message === "INVALID_ORDER_ITEMS" ||
      message === "DUPLICATE_ITEMS"
    ) {
      return NextResponse.json({ error: message }, { status: 400 });
    }

    console.error("Invoice recording failed:", error);

    return NextResponse.json(
      { error: "Unable to record invoice" },
      { status: 500 }
    );
  }
}
