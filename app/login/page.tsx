"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const DEMO_SESSION_STORAGE_KEY = "formation-recognition-demo-session";
const POST_LOGIN_STORAGE_KEY = "formation-recognition-post-login";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const enterDemoAccount = async () => {
    setLoading(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        setMessage(error.message);
        return;
      }
      window.localStorage.setItem(DEMO_SESSION_STORAGE_KEY, "true");
      window.sessionStorage.setItem(POST_LOGIN_STORAGE_KEY, "1");
      router.push("/");
    } catch {
      setMessage("Could not enter the guest account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail === "demo" && password === "demo") {
      await enterDemoAccount();
      return;
    }

    setLoading(true);
    setMessage("");

    if (!cleanEmail || !password) {
      setMessage("Please enter both email and password.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    window.sessionStorage.setItem(POST_LOGIN_STORAGE_KEY, "1");
    setLoading(false);
    router.push("/");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-sm">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Log In</h1>
        <p className="mb-6 text-sm text-slate-600">
          Log in to track your scores and compete on the leaderboard.
        </p>

        <div className="space-y-4">
          <input
            className="w-full rounded-xl border px-4 py-3 text-sm"
            placeholder="Email or demo"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <input
            className="w-full rounded-xl border px-4 py-3 text-sm"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Log In"}
          </button>

          <button
            type="button"
            onClick={enterDemoAccount}
            disabled={loading}
            className="w-full rounded-xl border border-slate-900 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
          >
            Guest Account
          </button>

          {message ? <p className="text-sm text-slate-600">{message}</p> : null}

          <p className="text-sm text-slate-600">
            Need an account?{" "}
            <Link href="/signup" className="font-semibold text-slate-900 underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
