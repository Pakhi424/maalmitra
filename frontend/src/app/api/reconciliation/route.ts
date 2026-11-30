
import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  purchaseOrders,
  purchaseOrderItems,
  deliveries,
  deliveryItems,
  invoices,
  invoiceItems,
} from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

const requestSchema = z.object({
  orderId: z.string().uuid(),
});

const money = (value: number) => Number(value.toFixed(2));

export async function POST(request: Request) {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json(
        { error: "Please log in to reconcile orders." },
        { status: 401 }
      );
    }

    const parsed = requestSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: "A valid orderId is required" },
        { status: 400 }
      );
    }

    const { orderId } = parsed.data;
    const businessId = session.business.businessId;

    const [order] = await db
      .select()
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.id, orderId),
          eq(purchaseOrders.businessId, businessId)
        )
      )
      .limit(1);

    if (!order) {
      return NextResponse.json(
        { error: "Purchase order not found in your business." },
        { status: 404 }
      );
    }

    const orderedItems = await db
      .select()
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.orderId, orderId));

    const deliveryRecords = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.orderId, orderId));

    const invoiceRecords = await db
      .select()
      .from(invoices)
      .where(eq(invoices.orderId, orderId));

    const deliveryIds = deliveryRecords.map((item) => item.id);
    const invoiceIds = invoiceRecords.map((item) => item.id);

    const receivedItems = deliveryIds.length
      ? await db.select().from(deliveryItems)
          .where(inArray(deliveryItems.deliveryId, deliveryIds))
      : [];

    const billedItems = invoiceIds.length
      ? await db.select().from(invoiceItems)
          .where(inArray(invoiceItems.invoiceId, invoiceIds))
      : [];

    const results = orderedItems.map((item) => {
      const received = receivedItems.filter(
        (entry) => entry.orderItemId === item.id
      );

      const billed = billedItems.filter(
        (entry) => entry.orderItemId === item.id
      );

      const receivedQuantity = received.reduce(
        (sum, entry) => sum + entry.receivedQuantity, 0
      );

      const damagedQuantity = received.reduce(
        (sum, entry) => sum + entry.damagedQuantity, 0
      );

      const usableQuantity = Math.max(
        0, receivedQuantity - damagedQuantity
      );

      const billedQuantity = billed.reduce(
        (sum, entry) => sum + entry.billedQuantity, 0
      );

      const billedAmount = billed.reduce(
        (sum, entry) =>
          sum + entry.billedQuantity * Number(entry.billedUnitPrice), 0
      );

      const agreedUnitPrice = Number(item.agreedUnitPrice);
      const expectedPayable = usableQuantity * agreedUnitPrice;

      const shortageQuantity = Math.max(
        0, item.orderedQuantity - receivedQuantity
      );

      const shortageAmount = shortageQuantity * agreedUnitPrice;
      const damageAmount = damagedQuantity * agreedUnitPrice;

      const extraBilledQuantity = Math.max(
        0, billedQuantity - item.orderedQuantity
      );

      const extraBillingAmount = extraBilledQuantity * agreedUnitPrice;

      const priceDifference = billed.reduce(
        (sum, entry) =>
          sum + entry.billedQuantity *
            (Number(entry.billedUnitPrice) - agreedUnitPrice),
        0
      );

      const rawCauses = [
        { cause: "shortage", amount: shortageAmount },
        { cause: "damage", amount: damageAmount },
        { cause: "extra_billing", amount: extraBillingAmount },
        { cause: "price_difference", amount: Math.max(0, priceDifference) },
      ];

      const positiveCauses = rawCauses.map((entry) => ({
        ...entry,
        amount: money(Math.max(0, entry.amount)),
      }));

      const grossCauses = money(
        positiveCauses.reduce((sum, entry) => sum + entry.amount, 0)
      );

      const disputedAmount = money(
        Math.max(0, billedAmount - expectedPayable)
      );

      // Scale cause amounts proportionally to the actual net disputed amount.
      // This prevents overlapping causes from exceeding the invoice discrepancy.
      let allocated = 0;
      const causes = positiveCauses.map((entry, index) => {
        const amount = index === positiveCauses.length - 1
          ? money(Math.max(0, disputedAmount - allocated))
          : grossCauses > 0
            ? money(disputedAmount * entry.amount / grossCauses)
            : 0;

        allocated = money(allocated + amount);

        return { cause: entry.cause, amount };
      });

      const underchargedAmount = money(
        Math.max(0, expectedPayable - billedAmount)
      );

      return {
        productName: item.productName,
        orderedQuantity: item.orderedQuantity,
        receivedQuantity,
        damagedQuantity,
        usableQuantity,
        billedQuantity,
        agreedUnitPrice: money(agreedUnitPrice),
        billedAmount: money(billedAmount),
        expectedPayable: money(expectedPayable),
        shortageQuantity,
        extraBilledQuantity,
        priceDifference: money(priceDifference),
        causes,
        disputedAmount,
        underchargedAmount,
        status: disputedAmount > 0
          ? "discrepancy"
          : underchargedAmount > 0
            ? "undercharged"
            : "matched",
      };
    });

    const totalDisputed = money(
      results.reduce((sum, item) => sum + item.disputedAmount, 0)
    );

    const totalExpected = money(
      results.reduce((sum, item) => sum + item.expectedPayable, 0)
    );

    const totalBilled = money(
      results.reduce((sum, item) => sum + item.billedAmount, 0)
    );

    const totalUndercharged = money(
      results.reduce((sum, item) => sum + item.underchargedAmount, 0)
    );

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      reconciliation: {
        status: totalDisputed > 0
          ? "discrepancy_found"
          : totalUndercharged > 0
            ? "undercharged"
            : "matched",
        totalExpectedPayable: totalExpected,
        totalBilled,
        totalDisputed,
        totalUndercharged,
        items: results,
      },
    });
  } catch (error) {
    console.error("Reconciliation failed:", error);

    return NextResponse.json(
      { error: "Unable to reconcile this purchase order" },
      { status: 500 }
    );
  }
}
