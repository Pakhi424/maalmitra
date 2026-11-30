"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Login failed.");
      }

      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5 py-10">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md rounded-3xl border border-gray-100 bg-white p-8 shadow-sm"
      >
        <div className="text-3xl font-extrabold">
          maal<span className="text-[#32835a]">mitra</span>
        </div>

        <h1 className="mt-8 text-2xl font-bold">Welcome back</h1>
        <p className="mt-2 text-sm text-gray-500">
          Log in to your business workspace.
        </p>

        <label className="mt-7 block text-sm font-medium">
          Email address
        </label>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field mt-2"
          placeholder="you@example.com"
        />

        <label className="mt-5 block text-sm font-medium">Password</label>
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field mt-2"
          placeholder="Enter your password"
        />

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <button
          disabled={loading}
          className="mt-7 w-full rounded-xl bg-[#286747] py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>

        <p className="mt-6 text-center text-sm text-gray-600">
          New to MaalMitra?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#286747] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </form>
    </main>
  );
}