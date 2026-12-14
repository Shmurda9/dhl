"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  ChevronDown,
  ChevronUp,
  LogOut,
  UserCheck,
  ExternalLink,
  Globe,
  X,
  Menu,
} from "lucide-react";
import {
  SORTED_MARKETS,
  findMarketByCode,
  findMarketByName,
  type MarketItem,
} from "@/lib/markets";

interface SessionUser {
  email: string;
  fullName: string;
}

const STORAGE_KEY = "dhl_selected_market";
const THIRTY_MINUTES_MS = 30 * 60 * 1000;

const SITE_SECTIONS = [
  {
    title: "Track a Shipment",
    description:
      "Look up live status, checkpoints, and delivery updates by waybill.",
    href: "/#track-section",
    keywords: ["track", "tracking", "waybill", "shipment", "status", "live"],
  },
  {
    title: "Ship & Get a Quote",
    description:
      "Explore shipping options, parcel & cargo services, and tariff tools.",
    href: "/#ship-section",
    keywords: [
      "ship",
      "shipping",
      "quote",
      "parcel",
      "cargo",
      "tariff",
      "business",
    ],
  },
  {
    title: "Customer Service",
    description: "Get support, service points, and shipment assistance.",
    href: "/#customer-service",
    keywords: [
      "customer service",
      "support",
      "help",
      "service point",
      "contact",
    ],
  },
  {
    title: "Customer Portal",
    description: "View your account shipments and delivery notifications.",
    href: "/portal",
    keywords: ["portal", "account", "mydhl", "shipments", "login", "register"],
  },
];

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [selectedMarket, setSelectedMarket] = useState<MarketItem>(
    () => findMarketByCode("US") || SORTED_MARKETS[0]
  );
  const [countryOpen, setCountryOpen] = useState(false);
  const [mobileCountryOpen, setMobileCountryOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const isAdminRoute = pathname?.startsWith("/admin") && pathname !== "/admin/login";

  const applyMarket = useCallback((market: MarketItem, saveManual = true) => {
    setSelectedMarket(market);
    if (typeof document !== "undefined" && market.lang) {
      document.documentElement.lang = market.lang;
    }
    if (saveManual && typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, market.code);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data) => {
        if (active) {
          setUser(data?.user || null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      });

    fetch("/api/auth/admin-session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data) => {
        if (active) {
          setIsAdminSession(Boolean(data?.authenticated || data?.admin));
        }
      })
      .catch(() => {
        if (active) setIsAdminSession(false);
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncFromStorage = () => {
      const savedCode = localStorage.getItem(STORAGE_KEY);
      const saved = findMarketByCode(savedCode);
      if (saved) {
        applyMarket(saved, false);
        return true;
      }
      return false;
    };

    if (!syncFromStorage()) {
      const region = navigator.language?.split("-")[1];
      const localeMarket = findMarketByCode(region);
      if (localeMarket) {
        applyMarket(localeMarket, false);
      } else {
        fetch("https://ipapi.co/json/")
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (localStorage.getItem(STORAGE_KEY)) return;
            const ipMarket =
              findMarketByCode(data?.country_code) ||
              findMarketByName(data?.country_name);
            if (ipMarket) {
              applyMarket(ipMarket, false);
            }
          })
          .catch(() => {});
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [pathname, applyMarket]);

  const adminActive = isAdminSession || isAdminRoute;

  const handleLogout = useCallback(async () => {
    setUser(null);
    setIsAdminSession(false);
    setPortalOpen(false);
    setMobileMenuOpen(false);

    try {
      if (adminActive) {
        await fetch("/api/admin/logout", {
          method: "POST",
          cache: "no-store",
        });
        if (typeof window !== "undefined") {
          window.location.replace("/admin/login");
          return;
        }
      }
      await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
    } finally {
      if (typeof window !== "undefined") {
        window.location.replace("/");
      }
    }
  }, [adminActive]);

  const hasActiveSession = Boolean(user || isAdminSession);

  useEffect(() => {
    if (!hasActiveSession || typeof window === "undefined") return;

    let timerId: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timerId);
      timerId = setTimeout(() => {
        void handleLogout();
      }, THIRTY_MINUTES_MS);
    };

    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];

    events.forEach((event) =>
      window.addEventListener(event, resetTimer, { passive: true })
    );
    resetTimer();

    return () => {
      clearTimeout(timerId);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [hasActiveSession, handleLogout]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const matchingSections = useMemo(() => {
    if (!trimmedQuery) return SITE_SECTIONS;
    return SITE_SECTIONS.filter(
      (sec) =>
        sec.title.toLowerCase().includes(trimmedQuery) ||
        sec.description.toLowerCase().includes(trimmedQuery) ||
        sec.keywords.some((k) => k.includes(trimmedQuery))
    );
  }, [trimmedQuery]);

  const looksLikeTrackingCode =
    /^(DHL[-_ ]?[A-Z0-9]+|[A-Z]{2,4}\d{4,})$/i.test(searchQuery.trim());

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    if (looksLikeTrackingCode) {
      setSearchOpen(false);
      setMobileMenuOpen(false);
      router.push(`/track/${encodeURIComponent(q.toUpperCase())}`);
      return;
    }

    if (matchingSections.length > 0) {
      const target = matchingSections[0].href;
      setSearchOpen(false);
      setMobileMenuOpen(false);
      router.push(target);
    }
  };

  return (
    <header className="w-full bg-white border-b border-neutral-200 relative z-40">
      {/* Top Yellow Bar */}
      <div className="w-full bg-[#FFCC00] border-b border-amber-400/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] sm:h-16 flex items-center justify-between gap-4 text-xs text-neutral-900">
          {/* SVG Logo Centered Vertically in Yellow Bar */}
      <Link
        href="/"
        aria-label="DHL Home"
        className="inline-flex items-center justify-center shrink-0 my-auto"
      >
        <img
          src="/image/dhl-logo.svg"
          alt="DHL"
          className="h-6 sm:h-7 w-auto object-contain block contrast-125"
        />
      </Link>

          {/* Mobile: Hamburger Menu on Far Right */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => {
                const next = !prev;
                if (!next) {
                  setMobileCountryOpen(false);
                }
                return next;
              });
              setCountryOpen(false);
              setPortalOpen(false);
            }}
            aria-label="Toggle navigation menu"
            className="md:hidden p-1.5 rounded-[3px] text-neutral-900 hover:bg-amber-300/70 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <Menu className="w-6 h-6 stroke-[2.2]" />
            )}
          </button>

          {/* Desktop: Right Utility Controls */}
          <div className="hidden md:flex items-center gap-5 text-xs text-neutral-900">
            <Link
              href="/#customer-service"
              className="inline-flex items-center gap-1 text-xs text-neutral-900 hover:underline transition-colors"
            >
              <span>Find a Service Point</span>
              <ExternalLink className="w-3.5 h-3.5 text-neutral-900" />
            </Link>

            {/* Full A-Z Country Dropdown with Flags */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCountryOpen((prev) => !prev);
                  setPortalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-neutral-900 hover:underline cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-neutral-900 shrink-0" />
                <span>
                  {selectedMarket.flag} {selectedMarket.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-900 shrink-0" />
              </button>

              {countryOpen && (
                <div className="absolute right-0 mt-2 w-64 max-h-72 overflow-y-auto bg-white border border-neutral-200 rounded-[3px] shadow-lg py-1 z-50 text-xs text-neutral-900">
                  {SORTED_MARKETS.map((market) => (
                    <button
                      key={market.code + market.name}
                      type="button"
                      onClick={() => {
                        applyMarket(market, true);
                        setCountryOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-amber-50 cursor-pointer flex items-center gap-2 ${
                        selectedMarket.code === market.code
                          ? "bg-amber-100/70 font-semibold text-neutral-900"
                          : "text-neutral-900"
                      }`}
                    >
                      <span className="text-sm leading-none">{market.flag}</span>
                      <span className="truncate">{market.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs text-neutral-900 hover:underline cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-neutral-900" />
              <span>Search</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Main White Navigation Bar */}
      <div className="hidden md:block bg-white border-b border-neutral-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4 text-xs text-neutral-900">
          <nav className="flex items-center gap-6 text-xs text-neutral-900">
            <Link
              href="/#track-section"
              className="text-xs text-neutral-900 hover:underline"
            >
              Track
            </Link>
            <Link
              href="/#ship-section"
              className="inline-flex items-center gap-1 text-xs text-neutral-900 hover:underline"
            >
              <span>Ship</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-900" />
            </Link>
            <Link
              href="/#customer-service"
              className="text-xs text-neutral-900 hover:underline"
            >
              Customer Service
            </Link>
          </nav>

          {/* Right Side: Admin Session, Logged-In Customer, or Customer Portal Logins */}
          <div className="flex items-center text-xs text-neutral-900">
            {adminActive ? (
              <div className="relative flex items-center gap-4">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:underline"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#D40511]" />
                  <span>Admin Desk</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D40511] hover:underline cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPortalOpen((prev) => !prev);
                    setCountryOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-900 hover:underline cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-neutral-900" />
                  <span>{user.fullName}</span>
                  {portalOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-neutral-900" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-900" />
                  )}
                </button>

                {portalOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-neutral-200 rounded-[3px] shadow-lg py-1.5 z-50 text-xs text-neutral-900">
                    <div className="px-3.5 py-2 border-b border-neutral-100 text-xs text-neutral-900 truncate">
                      {user.email}
                    </div>
                    <Link
                      href="/portal"
                      onClick={() => setPortalOpen(false)}
                      className="block px-3.5 py-2 text-xs text-neutral-900 hover:bg-neutral-50"
                    >
                      My Customer Portal
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3.5 py-2 text-xs text-neutral-900 hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-neutral-900" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPortalOpen((prev) => !prev);
                    setCountryOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-neutral-900 hover:underline cursor-pointer"
                >
                  <span>Customer Portal Logins</span>
                  {portalOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-neutral-900" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-900" />
                  )}
                </button>

                {portalOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-neutral-200 rounded-[3px] shadow-lg py-1.5 z-50 text-xs text-neutral-900">
                    <Link
                      href="/portal"
                      onClick={() => setPortalOpen(false)}
                      className="block px-3.5 py-2 text-xs text-neutral-900 hover:bg-neutral-50"
                    >
                      Customer Login &amp; Register
                    </Link>
                    <Link
                      href="/#track-section"
                      onClick={() => setPortalOpen(false)}
                      className="block px-3.5 py-2 text-xs text-neutral-900 hover:bg-neutral-50"
                    >
                      Track Shipment by Waybill
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-neutral-200 shadow-lg divide-y divide-neutral-200 text-sm text-neutral-900">
          <Link
            href="/#track-section"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-4 py-3.5 font-medium hover:bg-neutral-50"
          >
            Track
          </Link>

          <Link
            href="/#ship-section"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-4 py-3.5 font-medium hover:bg-neutral-50"
          >
            <span>Ship</span>
            <ChevronDown className="w-4 h-4 text-neutral-600" />
          </Link>

          <Link
            href="/#customer-service"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-4 py-3.5 font-medium hover:bg-neutral-50"
          >
            Customer Service
          </Link>

          {adminActive ? (
            <div className="px-4 py-3.5 space-y-2.5 bg-neutral-50/60">
              <div className="text-xs font-semibold text-neutral-700">
                Signed in as Administrator
              </div>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between py-1 font-semibold text-neutral-900"
              >
                <span>Shipment Dispatch</span>
                <span className="text-[#D40511]">&gt;</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 py-1 text-xs text-[#D40511] font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : user ? (
            <div className="px-4 py-3.5 space-y-2 bg-neutral-50/60">
              <div className="text-xs text-neutral-600 truncate">
                {user.fullName} ({user.email})
              </div>
              <Link
                href="/portal"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between py-1 font-semibold text-neutral-900"
              >
                <span>Customer Portal Logins</span>
                <span className="text-[#D40511]">&gt;</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 py-1 text-xs text-[#D40511] font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/portal"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-4 py-3.5 font-medium hover:bg-neutral-50"
            >
              <span className="inline-flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-neutral-800" />
                <span>Customer Portal Logins</span>
              </span>
              <span className="text-[#D40511] font-bold">&gt;</span>
            </Link>
          )}

          {/* Search inside Mobile Menu */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-4 py-3.5 text-left font-medium hover:bg-neutral-50 cursor-pointer"
          >
            <Search className="w-4 h-4 text-neutral-800" />
            <span>Search</span>
          </button>

          {/* Change Location inside Mobile Menu */}
          <div>
            <button
              type="button"
              onClick={() => setMobileCountryOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-left font-medium hover:bg-neutral-50 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                <span className="text-base leading-none">
                  {selectedMarket.flag}
                </span>
                <span>Change Location ({selectedMarket.name})</span>
              </span>
              {mobileCountryOpen ? (
                <ChevronUp className="w-4 h-4 text-neutral-600" />
              ) : (
                <ChevronDown className="w-4 h-4 text-neutral-600" />
              )}
            </button>

            {mobileCountryOpen && (
              <div className="max-h-60 overflow-y-auto bg-neutral-50 px-4 py-2 space-y-1 border-t border-neutral-200 text-xs">
                {SORTED_MARKETS.map((market) => (
                  <button
                    key={market.code + market.name}
                    type="button"
                    onClick={() => {
                      applyMarket(market, true);
                      setMobileCountryOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left py-2 px-2 rounded flex items-center justify-between cursor-pointer ${
                      selectedMarket.code === market.code
                        ? "bg-amber-100 font-bold text-neutral-900"
                        : "text-neutral-800 hover:bg-white"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span>{market.flag}</span>
                      <span>{market.name}</span>
                    </span>
                    {selectedMarket.code === market.code && (
                      <span className="text-[11px] text-[#D40511] font-bold">
                        Active
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Expandable Site + Tracking Search Bar */}
      {searchOpen && (
        <div className="bg-white border-t border-neutral-200 shadow-md">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-3 text-xs text-neutral-900">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2"
            >
              <Search className="w-4 h-4 text-neutral-900 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Track, Ship, Customer Service, Portal, or enter a tracking code..."
                className="w-full px-3 py-2 text-xs text-neutral-900 border border-neutral-300 rounded-[3px] focus:outline-none focus:border-[#D40511]"
              />
              <button
                type="submit"
                className="bg-[#D40511] hover:bg-red-700 text-white text-xs px-4 py-2 rounded-[3px] cursor-pointer shrink-0"
              >
                Go
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-neutral-900 hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            {looksLikeTrackingCode && (
              <div className="text-xs text-neutral-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-[3px] flex items-center justify-between">
                <span>
                  Track waybill{" "}
                  <strong>{searchQuery.trim().toUpperCase()}</strong>
                </span>
                <Link
                  href={`/track/${encodeURIComponent(
                    searchQuery.trim().toUpperCase()
                  )}`}
                  onClick={() => setSearchOpen(false)}
                  className="text-xs text-neutral-900 underline"
                >
                  Open Live Tracking →
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {matchingSections.map((sec) => (
                <Link
                  key={sec.title}
                  href={sec.href}
                  onClick={() => setSearchOpen(false)}
                  className="p-2.5 border border-neutral-200 hover:border-[#D40511] rounded-[3px] transition-colors block text-neutral-900"
                >
                  <div className="text-xs text-neutral-900">{sec.title}</div>
                  <div className="text-xs text-neutral-900 mt-0.5">
                    {sec.description}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
