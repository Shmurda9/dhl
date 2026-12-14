"use client";

import { useEffect } from "react";
import { findMarketByCode, findMarketByName } from "@/lib/markets";

const STORAGE_KEY = "dhl_selected_market";

export default function LanguageSelector() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const applyLang = (lang?: string, dir?: "ltr" | "rtl") => {
      if (lang) {
        document.documentElement.lang = lang;
      }
      if (dir) {
        document.documentElement.dir = dir;
      }
    };

    const syncFromSavedOrLocale = () => {
      const savedCode = localStorage.getItem(STORAGE_KEY);
      const savedMarket = findMarketByCode(savedCode);
      if (savedMarket) {
        applyLang(
          savedMarket.lang || "en",
          savedMarket.lang === "ar" ? "rtl" : "ltr"
        );
        return true;
      }

      const localeRegion = navigator.language?.split("-")[1];
      const localeMarket = findMarketByCode(localeRegion);
      if (localeMarket) {
        applyLang(
          localeMarket.lang || "en",
          localeMarket.lang === "ar" ? "rtl" : "ltr"
        );
      }
      return false;
    };

    if (!syncFromSavedOrLocale()) {
      fetch("https://ipapi.co/json/")
        .then((res) => (res.ok ? res.json() : null))
        .then((info) => {
          if (localStorage.getItem(STORAGE_KEY)) return;
          const ipMarket =
            findMarketByCode(info?.country_code) ||
            findMarketByName(info?.country_name);
          if (ipMarket) {
            applyLang(
              ipMarket.lang || "en",
              ipMarket.lang === "ar" ? "rtl" : "ltr"
            );
          }
        })
        .catch(() => {});
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        syncFromSavedOrLocale();
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return null;
}
