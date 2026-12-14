"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, AlertCircle } from "lucide-react";

export default function AdminLoginPage() {
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [error, setError] = useState("");
const [loading, setLoading] = useState(false);
const router = useRouter();

const handleSubmit = async (e: React.FormEvent) => {
e.preventDefault();
setError("");
setLoading(true);

try {
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    setError(data?.error || "Login failed.");
    setLoading(false);
    return;
  }

  router.push("/admin");
  router.refresh();
} catch {
  setError("Network error while signing in.");
  setLoading(false);
}
};

return (
<div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center px-4">
<div className="w-full max-w-md bg-white border border-neutral-200 rounded-[3px] shadow-sm overflow-hidden">
<div className="bg-[#FFCC00] border-b-4 border-[#D40511] px-6 py-5">
<div className="flex items-center gap-2 text-neutral-900 font-extrabold text-lg">
<Lock className="w-5 h-5 text-[#D40511]" />
<span>Dispatch & Operations Login</span>
</div>
<p className="text-xs text-neutral-800 mt-1">
Restricted access. Enter authorized credentials to continue.
</p>
</div>

    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-[#D40511] text-xs px-3.5 py-2.5 rounded-[3px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-neutral-700 mb-1">
          Admin Email
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@example.com"
          className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-[3px] focus:outline-none focus:border-[#D40511]"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-neutral-700 mb-1">
          Password
        </label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-[3px] focus:outline-none focus:border-[#D40511]"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-[#D40511] hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-[3px] cursor-pointer transition-colors"
      >
        {loading ? "Verifying..." : "Sign In to Dispatch"}
      </button>
    </form>
  </div>
</div>
);
}