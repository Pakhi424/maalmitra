
import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  products,
  suppliers,
  purchaseOrders,
  purchaseOrderItems,
} from "@/db/schema";
import { getCurrentBusiness } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getCurrentBusiness();

    if (!session) {
      return NextResponse.json(
        { error: "Please log in to continue." },
        { status: 401 }
      );
    }

    const businessId = session.business.businessId;

    const [inventory, supplierList, orderRows] = await Promise.all([
      db
        .select({
          id: products.id,
          name: products.name,
          category: products.category,
          unit: products.unit,
          currentStock: products.currentStock,
          minimumStock: products.minimumStock,
        })
        .from(products)
        .where(eq(products.businessId, businessId)),

      db
        .select({
          id: suppliers.id,
          name: suppliers.name,
          phone: suppliers.phone,
        })
        .from(suppliers)
        .where(eq(suppliers.businessId, businessId)),

      db
        .select({
          id: purchaseOrders.id,
          orderNumber: purchaseOrders.orderNumber,
          status: purchaseOrders.status,
          createdAt: purchaseOrders.createdAt,
          supplierId: suppliers.id,
          supplierName: suppliers.name,
        })
        .from(purchaseOrders)
        .innerJoin(
          suppliers,
          eq(purchaseOrders.supplierId, suppliers.id)
        )
        .where(eq(purchaseOrders.businessId, businessId))
        .orderBy(desc(purchaseOrders.createdAt))
        .limit(20),
    ]);

    const orderIds = orderRows.map((order) => order.id);

    const orderItems = orderIds.length
      ? await db
          .select({
            id: purchaseOrderItems.id,
            orderId: purchaseOrderItems.orderId,
            productName: purchaseOrderItems.productName,
            unit: purchaseOrderItems.unit,
            orderedQuantity: purchaseOrderItems.orderedQuantity,
            agreedUnitPrice: purchaseOrderItems.agreedUnitPrice,
          })
          .from(purchaseOrderItems)
          .where(inArray(purchaseOrderItems.orderId, orderIds))
      : [];

    const recentOrders = orderRows.map((order) => ({
      ...order,
      items: orderItems
        .filter((item) => item.orderId === order.id)
        .map(({ orderId: _orderId, ...item }) => item),
    }));

    const lowStockItems = inventory.filter(
      (item) =>
        Number(item.currentStock) <= Number(item.minimumStock)
    );

    return NextResponse.json({
      user: session.user,
      business: session.business,
      summary: {
        totalProducts: inventory.length,
        totalSuppliers: supplierList.length,
        totalOrders: orderRows.length,
        lowStockItems: lowStockItems.length,
      },
      inventory,
      suppliers: supplierList,
      recentOrders,
    });
  } catch (error) {
    console.error("Dashboard error:", error);

    return NextResponse.json(
      { error: "Could not load dashboard data." },
      { status: 500 }
    );
  }
}
