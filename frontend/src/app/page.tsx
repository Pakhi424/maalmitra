"use client";

import { useEffect, useState, FormEvent } from "react";
import VoiceAssistant from "@/components/VoiceAssistant";

type Product = {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  currentStock: string;
  minimumStock: string;
};

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
};

type DashboardData = {
  user: { name: string; email: string };
  business: { businessName: string; location: string | null };
  summary: {
    totalProducts: number;
    totalSuppliers: number;
    totalOrders: number;
    lowStockItems: number;
  };
  inventory: Product[];
  suppliers: Supplier[];
  recentOrders: {
    id: string;
    orderNumber: string;
    status: string;
    createdAt: string;
  }[];
};

type Tab = "overview" | "inventory" | "suppliers";

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showProductForm, setShowProductForm] = useState(false);
  const [showSupplierForm, setShowSupplierForm] = useState(false);

  const [product, setProduct] = useState({
    name: "",
    category: "",
    unit: "pieces",
    currentStock: "0",
    minimumStock: "0",
    purchasePrice: "",
  });

  const [supplier, setSupplier] = useState({
    name: "",
    phone: "",
    address: "",
  });

  async function loadDashboard() {
    try {
      const response = await fetch("/api/dashboard");
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load dashboard");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: product.name,
          category: product.category || undefined,
          unit: product.unit,
          currentStock: Number(product.currentStock),
          minimumStock: Number(product.minimumStock),
          purchasePrice: product.purchasePrice
            ? Number(product.purchasePrice)
            : undefined,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add product");

      setProduct({
        name: "",
        category: "",
        unit: "pieces",
        currentStock: "0",
        minimumStock: "0",
        purchasePrice: "",
      });
      setShowProductForm(false);
      setNotice("Product added successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add product");
    } finally {
      setSaving(false);
    }
  }

  async function addSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(supplier),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add supplier");

      setSupplier({ name: "", phone: "", address: "" });
      setShowSupplierForm(false);
      setNotice("Supplier added successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add supplier");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4]">
        <p className="text-sm text-gray-500">Loading your business...</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] p-6">
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold">Unable to load MaalMitra</h1>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <button onClick={loadDashboard} className="mt-5 rounded-xl bg-[#286747] px-5 py-3 text-white">
            Try again
          </button>
        </div>
      </main>
    );
  }

  const navItems: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "inventory", label: "Inventory" },
    { id: "suppliers", label: "Suppliers" },
  ];

  return (
    <main className="min-h-screen bg-[#f6f7f4] text-[#202820]">
      <header className="border-b border-[#e6e9e2] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <div>
            <div className="text-2xl font-extrabold tracking-tight">
              maal<span className="text-[#32835a]">mitra</span>
            </div>
            <p className="text-xs text-gray-500">Business procurement, made simpler</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{data.user.name}</p>
              <p className="text-xs text-gray-500">{data.user.email}</p>
            </div>
            <button
              onClick={logout}
              className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#32835a]">YOUR WORKSPACE</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              {data.business.businessName}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {data.business.location || "Location not set"} · Welcome back, {data.user.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/orders"
              className="rounded-xl border border-[#286747] px-4 py-2.5 text-sm font-semibold text-[#286747] hover:bg-[#edf5ef]"
            >
              Purchase orders
            </a>
            <button
              onClick={() => { setShowSupplierForm(!showSupplierForm); setShowProductForm(false); }}
              className="rounded-xl border border-[#286747] px-4 py-2.5 text-sm font-semibold text-[#286747] hover:bg-[#edf5ef]"
            >
              + Add supplier
            </button>
            <button
              onClick={() => { setShowProductForm(!showProductForm); setShowSupplierForm(false); }}
              className="rounded-xl bg-[#286747] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#20563b]"
            >
              + Add product
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {notice}
          </div>
        )}

        {showProductForm && (
          <form onSubmit={addProduct} className="mt-6 rounded-2xl border border-[#e3e8df] bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add inventory product</h2>
              <button type="button" onClick={() => setShowProductForm(false)} className="text-sm text-gray-500">Close</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Product name">
                <input required value={product.name} onChange={e => setProduct({ ...product, name: e.target.value })} placeholder="e.g. Cooking Oil" className="field" />
              </Field>
              <Field label="Category">
                <input value={product.category} onChange={e => setProduct({ ...product, category: e.target.value })} placeholder="e.g. Groceries" className="field" />
              </Field>
              <Field label="Unit">
                <select value={product.unit} onChange={e => setProduct({ ...product, unit: e.target.value })} className="field">
                  {["pieces", "boxes", "packets", "kg", "grams", "litres", "bottles", "dozens", "bags", "cartons"].map(unit => <option key={unit}>{unit}</option>)}
                </select>
              </Field>
              <Field label="Current stock">
                <input required type="number" min="0" step="0.001" value={product.currentStock} onChange={e => setProduct({ ...product, currentStock: e.target.value })} className="field" />
              </Field>
              <Field label="Minimum stock alert">
                <input required type="number" min="0" step="0.001" value={product.minimumStock} onChange={e => setProduct({ ...product, minimumStock: e.target.value })} className="field" />
              </Field>
              <Field label="Purchase price (optional)">
                <input type="number" min="0.01" step="0.01" value={product.purchasePrice} onChange={e => setProduct({ ...product, purchasePrice: e.target.value })} placeholder="₹ per unit" className="field" />
              </Field>
            </div>
            <button disabled={saving} className="mt-5 rounded-xl bg-[#286747] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Saving..." : "Save product"}
            </button>
          </form>
        )}

        {showSupplierForm && (
          <form onSubmit={addSupplier} className="mt-6 rounded-2xl border border-[#e3e8df] bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add supplier</h2>
              <button type="button" onClick={() => setShowSupplierForm(false)} className="text-sm text-gray-500">Close</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Supplier name">
                <input required value={supplier.name} onChange={e => setSupplier({ ...supplier, name: e.target.value })} placeholder="Supplier or business name" className="field" />
              </Field>
              <Field label="Phone number">
                <input value={supplier.phone} onChange={e => setSupplier({ ...supplier, phone: e.target.value })} placeholder="Contact number" className="field" />
              </Field>
              <Field label="Address">
                <input value={supplier.address} onChange={e => setSupplier({ ...supplier, address: e.target.value })} placeholder="City or address" className="field" />
              </Field>
            </div>
            <button disabled={saving} className="mt-5 rounded-xl bg-[#286747] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Saving..." : "Save supplier"}
            </button>
          </form>
        )}

        <nav className="mt-8 flex gap-2 border-b border-[#e3e8df]">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold ${
                tab === item.id
                  ? "border-[#32835a] text-[#286747]"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <section className="mt-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Products" value={data.summary.totalProducts} />
              <Metric label="Suppliers" value={data.summary.totalSuppliers} />
              <Metric label="Purchase orders" value={data.summary.totalOrders} />
              <Metric label="Low-stock items" value={data.summary.lowStockItems} warning={data.summary.lowStockItems > 0} />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-[#e5e9e1] bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">Inventory snapshot</h2>
                  <button onClick={() => setTab("inventory")} className="text-sm font-semibold text-[#32835a]">View all</button>
                </div>
                {data.inventory.length === 0 ? (
                  <EmptyState text="Your inventory is empty. Add your first product to get started." />
                ) : (
                  <div className="mt-4 divide-y divide-gray-100">
                    {data.inventory.slice(0, 5).map(item => (
                      <div key={item.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-sm font-semibold">{item.name}</p>
                          <p className="text-xs text-gray-500">{item.category || "Uncategorised"}</p>
                        </div>
                        <p className="text-sm font-semibold">{Number(item.currentStock).toLocaleString("en-IN")} {item.unit}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-[#e5e9e1] bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">Your suppliers</h2>
                  <button onClick={() => setTab("suppliers")} className="text-sm font-semibold text-[#32835a]">View all</button>
                </div>
                {data.suppliers.length === 0 ? (
                  <EmptyState text="No suppliers added yet. Save your supplier contacts here." />
                ) : (
                  <div className="mt-4 divide-y divide-gray-100">
                    {data.suppliers.slice(0, 5).map(item => (
                      <div key={item.id} className="flex items-center justify-between py-3">
                        <p className="text-sm font-semibold">{item.name}</p>
                        <p className="text-xs text-gray-500">{item.phone || "No phone added"}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </section>
        )}

        {tab === "inventory" && (
          <section className="mt-6 rounded-2xl border border-[#e5e9e1] bg-white p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Inventory</h2>
                <p className="mt-1 text-sm text-gray-500">Products and current stock for your business.</p>
              </div>
              <button onClick={() => setShowProductForm(true)} className="rounded-xl bg-[#286747] px-4 py-2.5 text-sm font-semibold text-white">+ Add product</button>
            </div>
            {data.inventory.length === 0 ? (
              <EmptyState text="No products yet. Add a product to start tracking stock." />
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-gray-400">
                    <tr><th className="py-3">Product</th><th>Category</th><th>Current stock</th><th>Minimum stock</th><th>Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.inventory.map(item => {
                      const low = Number(item.currentStock) <= Number(item.minimumStock);
                      return (
                        <tr key={item.id}>
                          <td className="py-4 font-semibold">{item.name}</td>
                          <td>{item.category || "—"}</td>
                          <td>{Number(item.currentStock).toLocaleString("en-IN")} {item.unit}</td>
                          <td>{Number(item.minimumStock).toLocaleString("en-IN")} {item.unit}</td>
                          <td><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${low ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>{low ? "Low stock" : "In stock"}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "suppliers" && (
          <section className="mt-6 rounded-2xl border border-[#e5e9e1] bg-white p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Suppliers</h2>
                <p className="mt-1 text-sm text-gray-500">Your saved supplier directory.</p>
              </div>
              <button onClick={() => setShowSupplierForm(true)} className="rounded-xl bg-[#286747] px-4 py-2.5 text-sm font-semibold text-white">+ Add supplier</button>
            </div>
            {data.suppliers.length === 0 ? (
              <EmptyState text="No suppliers added yet. Add your first supplier." />
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {data.suppliers.map(item => (
                  <div key={item.id} className="rounded-xl border border-gray-100 p-4">
                    <p className="font-semibold">{item.name}</p>
                    <p className="mt-1 text-sm text-gray-500">{item.phone || "No phone number"}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-[#e3e8df] pt-5 text-xs text-gray-400 sm:flex-row">
          <span>MaalMitra · Voice-first procurement for Indian businesses</span>
          <span>{data.business.businessName} · Private workspace</span>
        </footer>
      </div>
    
      <VoiceAssistant />
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

function Metric({ label, value, warning = false }: { label: string; value: number; warning?: boolean }) {
  return (
    <div className="rounded-2xl border border-[#e5e9e1] bg-white p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${warning ? "text-amber-600" : "text-[#202820]"}`}>{value}</p>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-gray-200 px-5 py-8 text-center">
      <p className="text-sm text-gray-500">{text}</p>
    </div>
  );
}

