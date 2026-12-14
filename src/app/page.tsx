"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CalendarCheck,
  FileSpreadsheet,
  Building2,
  Plane,
  Ship,
  Truck,
  TrainFront,
  ChevronRight,
  ArrowUp,
} from "lucide-react";
import Header from "@/components/Header";
import { BRAND } from "@/lib/brand";

export default function HomePage() {
  const [trackingCode, setTrackingCode] = useState("");
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const router = useRouter();

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      {/* Compact Top Yellow Header + Mobile Menu */}
      <Header />

      {/* Hero Section with Background Photo Extending Behind Service Cards */}
      <section
        id="track"
        className="relative bg-stone-800 text-white pt-10 sm:pt-16 pb-10 sm:pb-14 px-4 overflow-hidden"
      >
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('/image/hero-background.jpg')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-stone-900/55 via-stone-900/35 to-stone-900/45" />

        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="max-w-2xl mx-auto sm:mx-0">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight mb-4 sm:mb-5">
              Track Your Shipment
            </h1>

            <form
              onSubmit={handleTrack}
              className="flex flex-col sm:flex-row gap-2.5 sm:gap-0 sm:bg-white sm:p-1.5 rounded-[3px] sm:shadow-lg sm:items-stretch"
            >
              <input
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Enter your tracking number(s)"
                className="flex-1 bg-white px-4 py-3 text-neutral-800 placeholder-neutral-400 text-sm rounded-[3px] sm:rounded-none shadow-md sm:shadow-none focus:outline-none"
                required
              />
              <button
                type="submit"
                className="bg-[#D40511] hover:bg-red-700 text-white font-semibold px-7 py-3 rounded-[3px] text-sm shadow-md sm:shadow-none transition-colors cursor-pointer shrink-0 w-full sm:w-auto"
              >
                Track
              </button>
            </form>
          </div>

          {/* 3 Service Cards Inside Hero Over Background Photo */}
          <div id="services" className="mt-10 sm:mt-14 w-full text-neutral-900">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-0 bg-transparent md:bg-white md:rounded-[3px] md:shadow-md md:border md:border-neutral-200 md:divide-x md:divide-neutral-200">
              <a
                href="#shipping-options"
                className="bg-white py-5 px-5 md:py-4 md:px-5 rounded-[3px] md:rounded-none shadow-sm md:shadow-none text-center flex flex-col items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                <CalendarCheck className="w-6 h-6 text-[#D40511] mb-2" />
                <h2 className="font-bold text-sm text-neutral-900">Ship Now</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Find the right service
                </p>
              </a>

              <a
                href="#shipping-options"
                className="bg-white py-5 px-5 md:py-4 md:px-5 rounded-[3px] md:rounded-none shadow-sm md:shadow-none text-center flex flex-col items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                <FileSpreadsheet className="w-6 h-6 text-[#D40511] mb-2" />
                <h2 className="font-bold text-sm text-neutral-900">Get a Quote</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Estimate cost to share and compare
                </p>
              </a>

              <a
                href="#cargo-shipping"
                className="bg-white py-5 px-5 md:py-4 md:px-5 rounded-[3px] md:rounded-none shadow-sm md:shadow-none text-center flex flex-col items-center justify-center hover:bg-neutral-50 transition-colors relative overflow-hidden"
              >
                <span className="hidden md:block absolute top-0 right-0 w-0 h-0 border-t-[16px] border-t-[#FFCC00] border-l-[16px] border-l-transparent" />
                <Building2 className="w-6 h-6 text-[#D40511] mb-2" />
                <h2 className="font-bold text-sm text-neutral-900">
                  {BRAND.name} for Business
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5 max-w-[240px] leading-snug">
                  Shipping regularly? Request a business account and profit from exclusive benefits
                </p>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Tariff Developments Banner */}
      <section className="max-w-6xl mx-auto px-4 mt-10 sm:mt-14 w-full">
        <div className="bg-gradient-to-r from-[#FFCC00] via-[#FFD83B] to-[#FFCC00] rounded-[3px] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center shadow-sm">
          <div className="md:col-span-3 h-44 md:h-full bg-neutral-200">
            <img
              src="/image/navigate.jpg"
              alt="Navigating Latest Tariff Developments"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-9 p-6 sm:p-8">
            <h2 className="text-lg sm:text-2xl font-bold text-neutral-900">
              Navigating Latest Tariff Developments
            </h2>
            <p className="text-xs sm:text-sm text-neutral-800 mt-2 max-w-2xl leading-relaxed">
              Global trade is becoming increasingly complex as new U.S. tariffs and varying
              reciprocal measures emerge across countries and industries. At {BRAND.name}, we are
              committed to helping you navigate these changes.
            </p>
            <a
              href="#customer-service"
              className="inline-block mt-4 bg-[#D40511] hover:bg-red-700 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-[3px] transition-colors"
            >
              Explore Our U.S. Tariff Solutions
            </a>
          </div>
        </div>
      </section>

      {/* Document and Parcel Shipping */}
      <section id="shipping-options" className="max-w-6xl mx-auto px-4 mt-14 w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="md:col-span-5 bg-white border border-neutral-200 rounded-[3px] p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900">
              Document and Parcel Shipping
            </h2>
            <p className="text-sm font-semibold text-neutral-800 mt-1">For All Shippers</p>
            <div className="w-10 h-[2px] bg-[#D40511] my-3.5" />
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Learn about {BRAND.name} Express — the undisputed global leader in international
              express shipping.
            </p>
            <p className="text-xs font-bold text-neutral-900 mt-5 mb-3">Services Available</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-neutral-700">
              <span>• Next Possible Business Day</span>
              <span>• Tailored Business Solutions</span>
              <span>• Flexible Import/Export Options</span>
              <span>• Wide Variety of Optional Services</span>
            </div>
            <a
              href="#track"
              className="inline-block mt-6 bg-[#D40511] hover:bg-red-700 text-white text-xs font-semibold px-5 py-2.5 rounded-[3px] transition-colors"
            >
              Explore {BRAND.name} Express
            </a>
          </div>
          <div className="md:col-span-7 h-64 sm:h-80 md:h-[360px] bg-neutral-100 rounded-[3px] overflow-hidden">
            <img
              src="/image/parcel-shipping.jpg"
              alt="Document and Parcel Shipping"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* Cargo Shipping */}
      <section id="cargo-shipping" className="max-w-6xl mx-auto px-4 mt-14 w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="md:col-span-6 h-60 sm:h-80 bg-neutral-100 rounded-[3px] overflow-hidden">
            <img
              src="/image/cargo-shipping.jpg"
              alt="Cargo Shipping"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="md:col-span-6 bg-white border border-neutral-200 rounded-[3px] p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900">Cargo Shipping</h2>
            <p className="text-sm font-semibold text-neutral-800 mt-1">Business Only</p>
            <p className="text-xs sm:text-sm text-neutral-600 mt-2.5 leading-relaxed">
              Discover shipping and logistics service options from {BRAND.name} Global Forwarding.
            </p>

            <p className="text-xs font-bold text-neutral-900 mt-5 mb-3">Services Available</p>
            <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm font-medium text-neutral-800">
              <div className="flex items-center gap-2 py-1.5">
                <Plane className="w-4 h-4 text-[#D40511] shrink-0" />
                <span>Air Freight</span>
              </div>
              <div className="flex items-center gap-2 py-1.5">
                <Ship className="w-4 h-4 text-[#D40511] shrink-0" />
                <span>Ocean Freight</span>
              </div>
              <div className="flex items-center gap-2 py-1.5">
                <Truck className="w-4 h-4 text-[#D40511] shrink-0" />
                <span>Road Freight</span>
              </div>
              <div className="flex items-center gap-2 py-1.5">
                <TrainFront className="w-4 h-4 text-[#D40511] shrink-0" />
                <span>Rail Freight</span>
              </div>
            </div>
            <a
              href="#track"
              className="inline-block mt-6 bg-[#D40511] hover:bg-red-700 text-white text-xs font-semibold px-5 py-2.5 rounded-[3px] transition-colors"
            >
              Explore {BRAND.name} Global Forwarding
            </a>
          </div>
        </div>
      </section>

      {/* Important Service Updates */}
      <section className="max-w-6xl mx-auto px-4 mt-14 w-full">
        <h2 className="text-xl sm:text-2xl font-bold text-neutral-900">
          Important Service Updates
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-neutral-700 mt-1 mb-4">
          Service bulletins keep you up to date with news and alerts
        </p>
        <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-800">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-800 shrink-0" />
            <span>{BRAND.name} Express will implement weekly Fuel Surcharge updates &gt;</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-800 shrink-0" />
            <span>
              New Customs Rules for Shipments Under €150 From Outside the EU Starting July 1, 2026 &gt;
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-800 shrink-0" />
            <span>Operational Update Middle East &gt;</span>
          </li>
        </ul>
      </section>

      {/* Sustainability & Global Trade Cards */}
      <section className="max-w-6xl mx-auto px-4 mt-12 mb-16 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="bg-white border border-neutral-200 rounded-[3px] overflow-hidden flex flex-col">
            <div className="h-52 bg-neutral-100">
              <img
                src="/image/sustainability.jpg"
                alt="Sustainability"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6 flex items-start justify-between gap-4 flex-1">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-900">Sustainability</h3>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                  Sustainable business begins with low-carbon supply chains. Find out what we have
                  to offer and how we integrate sustainability into our operations to reduce
                  environmental impacts for your supply chain.
                </p>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#D40511] text-white flex items-center justify-center shrink-0 mt-1">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </article>

          <article className="bg-white border border-neutral-200 rounded-[3px] overflow-hidden flex flex-col">
            <div className="h-52 bg-neutral-100">
              <img
                src="/image/global-growth.jpg"
                alt="Global trade growth accelerates and globalization sets new record"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6 flex items-start justify-between gap-4 flex-1">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-900">
                  Global trade growth accelerates and globalization sets new record
                </h3>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                  Based on more than 30 million data points, the {BRAND.name} Globalization Tracker
                  offers the most comprehensive view of globalization available.
                </p>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#D40511] text-white flex items-center justify-center shrink-0 mt-1">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* Footer */}
      <footer
        id="customer-service"
        className="bg-[#f2f2f2] border-t border-neutral-300 text-neutral-700 mt-auto"
      >
        <div className="max-w-6xl mx-auto px-4 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 text-xs">
            <div>
              <h4 className="font-bold text-[#D40511] mb-3">Quick Links</h4>
              <ul className="space-y-2">
                <li>
                  <a href="#customer-service" className="hover:underline">
                    Customer Service
                  </a>
                </li>
                <li>
                  <Link href="/admin" className="hover:underline">
                    Customer Portal Logins
                  </Link>
                </li>
                <li>
                  <a href="#track" className="hover:underline">
                    Track a Shipment
                  </a>
                </li>
                <li>
                  <a href="#shipping-options" className="hover:underline">
                    Get a Quote
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-neutral-900 mb-3">Our Divisions</h4>
              <ul className="space-y-2">
                <li>{BRAND.name} Express</li>
                <li>{BRAND.name} Global Forwarding</li>
                <li>Other Global Divisions</li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-neutral-900 mb-3">Company Information</h4>
              <ul className="space-y-2">
                <li>About {BRAND.name}</li>
                <li>Delivered</li>
                <li>Careers</li>
                <li>Press Center</li>
                <li>Sustainability</li>
                <li>Brand Partnerships</li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-neutral-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-neutral-600">
            <div>
              <div className="flex items-center gap-2">
                <img
                  src="/image/glo-footer-logo.svg"
                  alt={`${BRAND.name} Group`}
                  className="h-9 sm:h-10 w-auto object-contain"
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
                <span>Fraud Awareness</span>
                <span>Legal Notice</span>
                <span>Terms of Use</span>
                <span>Privacy Notice</span>
                <span>Additional Information</span>
                <span>Cookie Settings</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span>{currentYear} © — all rights reserved</span>
              <a
                href="#track"
                aria-label="Back to top"
                className="w-8 h-8 rounded-[3px] bg-[#D40511] text-white flex items-center justify-center hover:bg-red-700"
              >
                <ArrowUp className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
