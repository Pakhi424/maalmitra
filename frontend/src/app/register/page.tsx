"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [location, setLocation] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("hi-IN");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          businessName,
          businessType,
          location,
          preferredLanguage,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Registration failed.");
      }

      window.location.href = "/";
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5 py-10">
      <form
        onSubmit={handleRegister}
        className="w-full max-w-lg rounded-3xl border border-gray-100 bg-white p-8 shadow-sm"
      >
        <div className="text-3xl font-extrabold">
          maal<span className="text-[#32835a]">mitra</span>
        </div>

        <h1 className="mt-8 text-2xl font-bold">
          Create your account
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Set up your business workspace and get started with MaalMitra.
        </p>

        <label className="mt-7 block text-sm font-medium">
          Your name
        </label>
        <input
          required
          minLength={2}
          maxLength={150}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field mt-2"
          placeholder="Enter your name"
          autoComplete="name"
        />

        <label className="mt-5 block text-sm font-medium">
          Email address
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field mt-2"
          placeholder="you@example.com"
          autoComplete="email"
        />

        <label className="mt-5 block text-sm font-medium">
          Password
        </label>
        <input
          type="password"
          required
          minLength={8}
          maxLength={100}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field mt-2"
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />

        <div className="my-7 border-t border-gray-100" />

        <h2 className="text-lg font-semibold">Your business</h2>
        <p className="mt-1 text-sm text-gray-500">
          Tell us a little about your shop.
        </p>

        <label className="mt-5 block text-sm font-medium">
          Business name
        </label>
        <input
          required
          minLength={2}
          maxLength={200}
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          className="field mt-2"
          placeholder="e.g. Sharma General Store"
        />

        <label className="mt-5 block text-sm font-medium">
          Business type
        </label>
        <input
          maxLength={100}
          value={businessType}
          onChange={(e) => setBusinessType(e.target.value)}
          className="field mt-2"
          placeholder="e.g. Grocery, Retail, Kirana"
        />

        <label className="mt-5 block text-sm font-medium">
          Business location
        </label>
        <input
          maxLength={200}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="field mt-2"
          placeholder="e.g. Raipur, Chhattisgarh"
        />

        <label className="mt-5 block text-sm font-medium">
          Preferred language
        </label>
        <select
          value={preferredLanguage}
          onChange={(e) => setPreferredLanguage(e.target.value)}
          className="field mt-2"
        >
          <option value="hi-IN">Hindi / Hinglish</option>
          <option value="en-IN">English</option>
        </select>

        {error && (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-7 w-full rounded-xl bg-[#286747] py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#286747] hover:underline"
          >
            Log in
          </Link>
        </p>
      </form>
    </main>
  );
}