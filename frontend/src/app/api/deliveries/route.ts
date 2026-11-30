
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  purchaseOrders,
  purchaseOrderItems,
  deliveries,
  deliveryItems,
} from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const deliverySchema = z.object({
  orderId: z.string().uuid(),
  items: z.array(
    z.object({
      orderItemId: z.string().uuid(),
      receivedQuantity: z.number().int().min(0),
      damagedQuantity: z.number().int().min(0),
    })
  ).min(1),
  notes: z.string().max(500).optional(),
}).refine(
  (data) =>
    data.items.every(
      (item) => item.damagedQuantity <= item.receivedQuantity
    ),
  { message: "Damaged quantity cannot exceed received quantity" }
);

export async function POST(request: Request) {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json(
        { error: "Please log in to record a delivery." },
        { status: 401 }
      );
    }

    const parsed = deliverySchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid delivery details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { orderId, items, notes } = parsed.data;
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

      const [delivery] = await tx
        .insert(deliveries)
        .values({ orderId, notes })
        .returning();

      const savedItems = await tx
        .insert(deliveryItems)
        .values(
          items.map((item) => ({
            deliveryId: delivery.id,
            orderItemId: item.orderItemId,
            receivedQuantity: item.receivedQuantity,
            damagedQuantity: item.damagedQuantity,
          }))
        )
        .returning();

      return { delivery, items: savedItems };
    });

    return NextResponse.json({
      success: true,
      message: "Delivery recorded successfully",
      data: result,
    }, { status: 201 });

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

    console.error("Delivery recording failed:", error);

    return NextResponse.json(
      { error: "Unable to record delivery" },
      { status: 500 }
    );
  }
}
