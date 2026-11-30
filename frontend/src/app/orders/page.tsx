
"use client";

import { useEffect, useState, FormEvent } from "react";

type Product = { id: string; name: string; unit: string };
type Supplier = { id: string; name: string };
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  supplierName?: string;
  createdAt?: string;
};

export default function OrdersPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supplierName, setSupplierName] = useState("");
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("50");
  const [unitPrice, setUnitPrice] = useState("800");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    const response = await fetch("/api/dashboard");
    if (!response.ok) {
      setMessage("Please log in to view purchase orders.");
      return;
    }
    const data = await response.json();
    setProducts(data.inventory ?? []);
    setSuppliers(data.suppliers ?? []);
    setOrders(data.recentOrders ?? []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSaving(true);

    try {
      const response = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName,
          productName,
          quantity: Number(quantity),
          unitPrice: Number(unitPrice),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error ?? "Could not create order.");
        return;
      }

      setMessage(`Order ${result.data.order.orderNumber} created successfully.`);
      await loadData();
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 p-6">
      <a href="/" className="text-sm text-green-700">← Back to dashboard</a>

      <section>
        <h1 className="text-2xl font-bold">Purchase Orders</h1>
        <p className="mt-1 text-sm text-gray-600">
          Create and manage orders with your suppliers.
        </p>
      </section>

      <form onSubmit={createOrder} className="space-y-4 rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Create a purchase order</h2>

        <label className="block text-sm font-medium">
          Supplier
          <select
            className="field mt-1"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            required
          >
            <option value="">Select supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.name}>
                {supplier.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium">
          Product
          <select
            className="field mt-1"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            required
          >
            <option value="">Select product</option>
            {products.map((product) => (
              <option key={product.id} value={product.name}>
                {product.name} ({product.unit})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block text-sm font-medium">
            Quantity
            <input
              className="field mt-1"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </label>

          <label className="block text-sm font-medium">
            Price per unit (₹)
            <input
              className="field mt-1"
              type="number"
              min="0.01"
              step="0.01"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
          </label>
        </div>

        <p className="text-sm text-gray-600">
          Order total: ₹
          {(Number(quantity) * Number(unitPrice)).toLocaleString("en-IN")}
        </p>

        <button
          type="submit"
          disabled={saving || !supplierName || !productName}
          className="rounded-lg bg-green-700 px-5 py-3 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Creating..." : "Create purchase order"}
        </button>

        {message && <p role="status" className="text-sm">{message}</p>}
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent orders</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-gray-500">No orders yet.</p>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="rounded-lg border p-4">
              <p className="font-medium">{order.orderNumber}</p>
              <p className="text-sm text-gray-600">Status: {order.status}</p>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
