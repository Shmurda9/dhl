"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Globe, RotateCcw } from "lucide-react";
import { BRAND } from "@/lib/brand";
import {
  MARKETS_BY_LETTER,
  SORTED_MARKETS,
  findMarketByCode,
  findMarketByName,
  type MarketItem,
} from "@/lib/markets";

const STORAGE_KEY = "dhl_selected_market";

export default function LocationSelectorPage() {
  const [selectedMarket, setSelectedMarket] = useState<MarketItem>(
    () => findMarketByCode("NG") || SORTED_MARKETS[0]
  );
  const [autoDetected, setAutoDetected] = useState(false);

  const letters = Object.keys(MARKETS_BY_LETTER).sort((a, b) =>
    a.localeCompare(b)
  );

  const applyMarket = (market: MarketItem, saveManual = true) => {
    setSelectedMarket(market);
    if (typeof document !== "undefined") {
      document.documentElement.lang = market.lang || "en";
    }
    if (saveManual && typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, market.code);
      setAutoDetected(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedCode = localStorage.getItem(STORAGE_KEY);
    const savedMarket = findMarketByCode(savedCode);
    if (savedMarket) {
      applyMarket(savedMarket, false);
      return;
    }

    // Try browser locale region first (e.g. "es-ES" -> "ES")
    const region = navigator.language?.split("-")[1];
    const localeMarket = findMarketByCode(region);
    if (localeMarket) {
      applyMarket(localeMarket, false);
      setAutoDetected(true);
    }

    // Best-effort IP geolocation fallback
    fetch("https://ipapi.co/json/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (localStorage.getItem(STORAGE_KEY)) return;
        const ipMarket =
          findMarketByCode(data?.country_code) ||
          findMarketByName(data?.country_name);
        if (ipMarket) {
          applyMarket(ipMarket, false);
          setAutoDetected(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleResetAutoDetect = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
    const region = navigator.language?.split("-")[1];
    const fallback = findMarketByCode(region) || findMarketByCode("NG") || SORTED_MARKETS[0];
    applyMarket(fallback, false);
    setAutoDetected(true);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col">
      {/* Top Yellow Header */}
      <header className="bg-gradient-to-r from-[#FFCC00] via-[#FFD633] to-[#FFCC00] border-b border-yellow-500/30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="inline-flex items-center">
            <img
              src={BRAND.logoUrl}
              alt={BRAND.name}
              className="h-10 sm:h-12 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-neutral-900">
            <Globe className="w-4 h-4 text-[#D40511]" />
            <span>
              Active Market: {selectedMarket.flag} {selectedMarket.name}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 sm:py-10 w-full flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#D40511] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>

          <button
            type="button"
            onClick={handleResetAutoDetect}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded border border-neutral-300 hover:border-[#D40511] text-neutral-700 hover:text-[#D40511] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Auto-Detect My Location
          </button>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          Choose your location
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 mt-2 mb-8">
          Select your market below; those sites that only have our {BRAND.name}{" "}
          Express division are marked with{" "}
          <span className="text-[#D40511] font-semibold">external icon</span>.
          {autoDetected && (
            <span className="block text-xs text-neutral-500 mt-1">
              Detected automatically from your device/location ({selectedMarket.flag}{" "}
              {selectedMarket.name}) — tap any country to change.
            </span>
          )}
        </p>

        {/* Alphabet Jump Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2.5 pb-8 mb-8 border-b border-neutral-200">
          {letters.map((letter) => (
            <a
              key={letter}
              href={`#letter-${letter}`}
              className="flex items-center justify-between px-3 py-2 border border-neutral-200 rounded hover:border-[#D40511] text-sm font-bold text-[#D40511]"
            >
              <span>{letter}</span>
              <span>↓</span>
            </a>
          ))}
        </div>

        {/* Country Directory A-Z */}
        <div className="space-y-10">
          {letters.map((letter) => (
            <section key={letter} id={`letter-${letter}`}>
              <h2 className="text-xl font-extrabold text-neutral-900 mb-4">
                {letter}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-1">
                {MARKETS_BY_LETTER[letter].map((country) => {
                  const isSelected = selectedMarket.code === country.code;
                  return (
                    <button
                      key={country.code + country.name}
                      type="button"
                      onClick={() => applyMarket(country, true)}
                      className={`flex items-center justify-between py-3 border-b border-neutral-200 text-left text-sm font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? "text-[#D40511] font-bold"
                          : "text-neutral-800 hover:text-[#D40511]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="text-base leading-none">
                          {country.flag}
                        </span>
                        <span>{country.name}</span>
                        {country.external ? (
                          <ExternalLink className="w-3.5 h-3.5 text-[#D40511]" />
                        ) : (
                          <span className="text-[#D40511] font-bold">&gt;</span>
                        )}
                      </span>
                      {isSelected && (
                        <span className="text-xs bg-[#FFCC00]/40 text-neutral-900 px-2 py-0.5 rounded font-bold">
                          Selected
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
