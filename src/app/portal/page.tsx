"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  ArrowRight,
  MapPin,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
  Eye,
  EyeOff,
  ChevronDown,
  Check,
} from "lucide-react";
import Header from "@/components/Header";
import {
  SORTED_MARKETS,
  findMarketByCode,
  findMarketByName,
} from "@/lib/markets";

interface PortalShipment {
  id: string;
  tracking_code: string;
  sender_name?: string;
  recipient_name?: string;
  origin: string;
  destination: string;
  current_location?: string;
  status: "PENDING" | "IN_TRANSIT" | "PAUSED" | "RESUMED" | "DELIVERED";
  estimated_delivery?: string;
}

interface CustomerUser {
  email: string;
  fullName: string;
}

type AuthMode = "login" | "register" | "forgot" | "reset";

const STORAGE_KEY = "dhl_selected_market";

const statusBadge: Record<string, string> = {
  PENDING: "bg-neutral-100 text-neutral-800 border-neutral-300",
  IN_TRANSIT: "bg-emerald-50 text-emerald-800 border-emerald-300",
  RESUMED: "bg-emerald-50 text-emerald-800 border-emerald-300",
  PAUSED: "bg-amber-50 text-amber-900 border-amber-300",
  DELIVERED: "bg-red-50 text-[#D40511] border-red-200",
};

export default function CustomerPortalPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Registration Step 1 fields (Full A-Z SORTED_MARKETS)
  const [countryIndex, setCountryIndex] = useState(0);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneType, setPhoneType] = useState("Mobile");
  const [mobileNumber, setMobileNumber] = useState("");

  // Password & Reset fields
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Password visibility toggles
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Feedback
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Dashboard shipments
  const [shipments, setShipments] = useState<PortalShipment[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(false);

  const selectedCountry = SORTED_MARKETS[countryIndex] || SORTED_MARKETS[0];

  const applyMarketIndex = (idx: number) => {
    if (idx < 0 || idx >= SORTED_MARKETS.length) return;
    setCountryIndex(idx);
    const market = SORTED_MARKETS[idx];
    if (typeof document !== "undefined" && market?.lang) {
      document.documentElement.lang = market.lang;
    }
  };

  const fetchAccountAndShipments = async () => {
    setLoadingShipments(true);
    try {
      const res = await fetch("/api/portal/shipments", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setShipments([]);
        return;
      }
      const data = await res.json();
      setUser(data.user || null);
      setShipments(data.shipments || []);
    } catch {
      setUser(null);
      setShipments([]);
    } finally {
      setLoadingShipments(false);
      setCheckingSession(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("verified") === "1") {
        setNotice("Your email has been verified! You can now sign in below.");
        setMode("login");
      }

      // 1. Saved market choice
      const savedCode = localStorage.getItem(STORAGE_KEY);
      const savedMarket = findMarketByCode(savedCode);
      if (savedMarket) {
        const savedIdx = SORTED_MARKETS.findIndex(
          (m) => m.code === savedMarket.code
        );
        if (savedIdx >= 0) {
          applyMarketIndex(savedIdx);
          fetchAccountAndShipments();
          return;
        }
      }

      // 2. Browser locale region (e.g. "es-ES" -> "ES", "en-NG" -> "NG")
      const localeRegion = navigator.language?.split("-")[1];
      const localeMarket = findMarketByCode(localeRegion);
      if (localeMarket) {
        const localeIdx = SORTED_MARKETS.findIndex(
          (m) => m.code === localeMarket.code
        );
        if (localeIdx >= 0) {
          applyMarketIndex(localeIdx);
        }
      }

      // 3. Best-effort IP location & language detection when no manual selection is saved
      fetch("https://ipapi.co/json/")
        .then((r) => (r.ok ? r.json() : null))
        .then((info) => {
          if (localStorage.getItem(STORAGE_KEY)) return;
          const ipMarket =
            findMarketByCode(info?.country_code) ||
            findMarketByName(info?.country_name);
          if (ipMarket) {
            const ipIdx = SORTED_MARKETS.findIndex(
              (m) => m.code === ipMarket.code
            );
            if (ipIdx >= 0) {
              applyMarketIndex(ipIdx);
            }
          }
        })
        .catch(() => {});
    }
    fetchAccountAndShipments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError("Please fill in your first name, last name, and email address.");
      return;
    }
    setRegisterStep(2);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          country: selectedCountry.name,
          phone: mobileNumber.trim()
            ? `${selectedCountry.dialCode} ${mobileNumber.trim()}`
            : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Registration failed.");
        setSubmitting(false);
        return;
      }

      setFirstName("");
      setLastName("");
      setEmail("");
      setMobileNumber("");
      setPassword("");
      setConfirmPassword("");
      setRegisterStep(1);
      setShowRegisterPassword(false);
      setNotice(
        data?.message ||
          "Account created! Check your email inbox to verify your address before signing in."
      );
      setMode("login");
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Invalid email or password.");
        setSubmitting(false);
        return;
      }

      setPassword("");
      setShowLoginPassword(false);
      await fetchAccountAndShipments();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Unable to send reset code.");
        setSubmitting(false);
        return;
      }

      setNotice(
        data?.message || "A 6-digit reset code has been sent to your email."
      );
      setResetCode("");
      setNewPassword("");
      setMode("reset");
    } catch {
      setError("Network error while sending reset code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: resetCode, newPassword }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Unable to reset password.");
        setSubmitting(false);
        return;
      }

      setNotice(
        data?.message || "Password updated! Sign in with your new password."
      );
      setResetCode("");
      setNewPassword("");
      setPassword("");
      setEmail("");
      setMode("login");
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      <Header />

      {!user && mode === "register" && (
        <div className="bg-white border-b border-neutral-200">
          <div className="max-w-lg mx-auto px-4 sm:px-5 pt-4 pb-3">
            <h2 className="text-base font-extrabold text-neutral-900">
              {registerStep === 1 ? "Personal Details" : "Security & Password"}
            </h2>
            <p className="text-xs text-neutral-600 mt-0.5">
              Step {registerStep} of 2
            </p>
          </div>
          <div className="max-w-lg mx-auto px-4 sm:px-5">
            <div className="h-1.5 w-full bg-neutral-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-700 transition-all duration-300"
                style={{ width: registerStep === 1 ? "50%" : "100%" }}
              />
            </div>
          </div>
        </div>
      )}

      {user && (
        <section className="bg-[#FFCC00] border-b-4 border-[#D40511] py-5 sm:py-6 px-4">
          <div className="max-w-5xl mx-auto">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-neutral-900/80">
              MyDHL+ Customer Access
            </span>
            <h1 className="text-xl sm:text-3xl font-extrabold text-neutral-950 tracking-tight mt-0.5 break-words">
              Welcome, {user.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-neutral-900/90 mt-1 break-words">
              Signed in as{" "}
              <span className="font-semibold break-all">{user.email}</span> —
              view your active shipments and live tracking updates.
            </p>
          </div>
        </section>
      )}

      <main className="w-full flex-1 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-6 sm:py-10">
          {checkingSession ? (
            <div className="max-w-lg mx-auto bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-600">
              Loading customer portal...
            </div>
          ) : !user ? (
            <div className="max-w-lg mx-auto bg-white border border-neutral-200 rounded-xl p-4 sm:p-8 shadow-xs space-y-5">
              {mode === "register" && (
                <div className="space-y-2">
                  <h1 className="text-xl sm:text-3xl font-extrabold text-neutral-900 leading-tight">
                    Create Your DHL Express Login
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-700">
                    Already registered?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("login");
                        setRegisterStep(1);
                        setError("");
                      }}
                      className="text-[#D40511] font-semibold underline hover:text-red-700 cursor-pointer"
                    >
                      Log in
                    </button>
                  </p>
                </div>
              )}

              {mode === "login" && (
                <div className="space-y-2">
                  <h1 className="text-xl sm:text-3xl font-extrabold text-neutral-900 leading-tight">
                    Log In to DHL Express
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-700">
                    New to DHL Express?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("register");
                        setRegisterStep(1);
                        setError("");
                      }}
                      className="text-[#D40511] font-semibold underline hover:text-red-700 cursor-pointer"
                    >
                      Create a login
                    </button>
                  </p>
                </div>
              )}

              {(mode === "forgot" || mode === "reset") && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError("");
                      setNotice("");
                    }}
                    className="text-xs font-semibold text-neutral-600 hover:text-[#D40511] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Log In</span>
                  </button>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-[#D40511]" />
                    <span>Reset Your Password</span>
                  </h1>
                </div>
              )}

              {notice && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs px-3.5 py-3 rounded-lg flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-300 text-[#D40511] text-xs px-3.5 py-3 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* REGISTER: STEP 1 OF 2 */}
              {mode === "register" && registerStep === 1 && (
                <form onSubmit={handleNextStep} className="space-y-3.5">
                  <div className="relative bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="text-xl leading-none shrink-0">
                        {selectedCountry.flag}
                      </span>
                      <div className="flex-1 min-w-0">
                        <label className="block text-[11px] font-semibold text-neutral-600">
                          Country or territory *
                        </label>
                        <select
                          value={countryIndex}
                          onChange={(e) => {
                            const nextIdx = Number(e.target.value);
                            applyMarketIndex(nextIdx);
                            const chosen = SORTED_MARKETS[nextIdx];
                            if (chosen && typeof window !== "undefined") {
                              localStorage.setItem(STORAGE_KEY, chosen.code);
                            }
                          }}
                          className="w-full text-sm font-bold text-neutral-900 uppercase bg-transparent focus:outline-none appearance-none cursor-pointer pr-6"
                        >
                          {SORTED_MARKETS.map((c, idx) => (
                            <option key={c.code} value={idx}>
                              {c.flag} {c.name.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <ChevronDown className="w-4 h-4 text-neutral-600 pointer-events-none" />
                      <span className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First Name"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last Name"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="relative bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Phone Type *
                    </label>
                    <select
                      value={phoneType}
                      onChange={(e) => setPhoneType(e.target.value)}
                      className="w-full text-sm font-medium text-neutral-900 bg-transparent focus:outline-none appearance-none cursor-pointer mt-0.5"
                    >
                      <option value="Mobile">Mobile</option>
                      <option value="Business">Business</option>
                      <option value="Home">Home</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-neutral-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 flex items-center gap-3">
                    <span className="text-xl leading-none">
                      {selectedCountry.flag}
                    </span>
                    <div>
                      <span className="block text-[11px] font-semibold text-neutral-600">
                        Country *
                      </span>
                      <span className="text-sm font-medium text-neutral-900">
                        {selectedCountry.dialCode}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="Mobile Number"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#D40511] hover:bg-[#b5040e] text-white font-bold text-sm py-3 rounded-lg cursor-pointer transition-colors mt-2 shadow-xs"
                  >
                    Next: Set Password
                  </button>
                </form>
              )}

              {/* REGISTER: STEP 2 OF 2 */}
              {mode === "register" && registerStep === 2 && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="bg-white border border-neutral-200 rounded-lg px-3.5 py-2.5 text-xs text-neutral-700 flex items-center justify-between gap-2">
                    <span className="break-all">
                      Registering as <strong>{email}</strong> (
                      {selectedCountry.flag} {selectedCountry.name})
                    </span>
                    <button
                      type="button"
                      onClick={() => setRegisterStep(1)}
                      className="text-[#D40511] font-semibold underline cursor-pointer shrink-0"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Create Password (min. 6 characters) *
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showRegisterPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create Password"
                        className="w-full pr-8 text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowRegisterPassword((prev) => !prev)
                        }
                        className="text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        {showRegisterPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Confirm Password *
                    </label>
                    <input
                      type={showRegisterPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter Password"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setRegisterStep(1)}
                      className="px-4 py-3 border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 font-bold text-sm rounded-lg cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-lg cursor-pointer transition-colors shadow-xs"
                    >
                      {submitting
                        ? "Creating Account..."
                        : "Create DHL Express Login"}
                    </button>
                  </div>
                </form>
              )}

              {/* LOGIN FORM */}
              {mode === "login" && (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-semibold text-neutral-600">
                        Password *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError("");
                          setNotice("");
                        }}
                        className="text-[11px] font-semibold text-[#D40511] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative flex items-center mt-0.5">
                      <input
                        type={showLoginPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        className="w-full pr-8 text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={
                          showLoginPassword ? "Hide password" : "Show password"
                        }
                        className="text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-lg cursor-pointer transition-colors shadow-xs"
                  >
                    {submitting ? "Logging In..." : "Log In"}
                  </button>
                </form>
              )}

              {/* FORGOT PASSWORD */}
              {mode === "forgot" && (
                <form onSubmit={handleSendResetCode} className="space-y-3.5">
                  <p className="text-xs text-neutral-600">
                    Enter your registered email address and we will send a
                    6-digit verification code to reset your password.
                  </p>
                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Registered Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-lg cursor-pointer transition-colors shadow-xs"
                  >
                    {submitting ? "Sending Code..." : "Send 6-Digit Reset Code"}
                  </button>
                </form>
              )}

              {/* RESET PASSWORD */}
              {mode === "reset" && (
                <form onSubmit={handleConfirmReset} className="space-y-3.5">
                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-sm text-neutral-900 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-semibold text-neutral-600">
                        6-Digit Verification Code *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError("");
                        }}
                        className="text-[11px] text-[#D40511] hover:underline cursor-pointer"
                      >
                        Resend code
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={resetCode}
                      onChange={(e) =>
                        setResetCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="123456"
                      className="w-full text-sm tracking-[0.3em] font-bold text-neutral-900 bg-transparent focus:outline-none mt-0.5"
                    />
                  </div>

                  <div className="bg-white border border-neutral-300 rounded-lg px-3.5 py-2.5 focus-within:border-neutral-900">
                    <label className="block text-[11px] font-semibold text-neutral-600">
                      New Password (min. 6 characters) *
                    </label>
                    <div className="relative flex items-center mt-0.5">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New Password"
                        className="w-full pr-8 text-sm text-neutral-900 bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-lg cursor-pointer transition-colors shadow-xs"
                  >
                    {submitting ? "Updating Password..." : "Update Password"}
                  </button>
                </form>
              )}

              <div className="pt-2 border-t border-neutral-200 flex items-center gap-2 text-[11px] text-neutral-500">
                <ShieldCheck className="w-4 h-4 text-[#D40511] shrink-0" />
                <span>
                  Email verification is required so you receive live shipment and
                  delivery updates.
                </span>
              </div>
            </div>
          ) : (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-bold text-neutral-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#D40511]" />
                  <span>Your Shipments ({shipments.length})</span>
                </h2>
              </div>

              {loadingShipments ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 text-sm text-neutral-600">
                  Loading your shipments...
                </div>
              ) : shipments.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center space-y-2">
                  <p className="text-sm font-semibold text-neutral-800">
                    No shipments found for {user.email} yet.
                  </p>
                  <p className="text-xs text-neutral-500">
                    When a shipment is created with your email address, it will
                    automatically appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {shipments.map((item) => {
                    const badgeClass =
                      statusBadge[item.status] ||
                      "bg-neutral-100 text-neutral-800 border-neutral-300";

                    return (
                      <div
                        key={item.id}
                        className="bg-white border border-neutral-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm sm:text-base font-extrabold text-neutral-900 tracking-wide">
                              {item.tracking_code}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                            >
                              {item.status.replace("_", " ")}
                            </span>
                          </div>

                          <div className="text-xs sm:text-sm text-neutral-800 font-semibold break-words">
                            {item.origin} → {item.destination}
                          </div>

                          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-4 text-xs text-neutral-600">
                            <span className="inline-flex items-start sm:items-center gap-1 break-words">
                              <MapPin className="w-3.5 h-3.5 text-[#D40511] shrink-0 mt-0.5 sm:mt-0" />
                              <span>
                                Current Checkpoint:{" "}
                                <strong className="text-neutral-900">
                                  {item.current_location || item.origin}
                                </strong>
                              </span>
                            </span>
                            {item.estimated_delivery && (
                              <span className="break-words">
                                ETA:{" "}
                                <strong className="text-neutral-900">
                                  {item.estimated_delivery}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>

                        <Link
                          href={`/track/${encodeURIComponent(item.tracking_code)}`}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#D40511] hover:bg-[#b5040e] text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-lg shrink-0 transition-colors shadow-xs"
                        >
                          <span>Live Tracking</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
