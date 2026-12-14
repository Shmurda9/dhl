"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Truck,
  MapPin,
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Navigation,
} from "lucide-react";
import Header from "@/components/Header";
import { supabase } from "@/lib/supabase";
import { BRAND } from "@/lib/brand";

interface ShipmentEvent {
  id: string;
  status: string;
  location: string;
  description?: string;
  note?: string;
  created_at: string;
}

interface Shipment {
  id: string;
  tracking_code: string;
  sender_name?: string;
  recipient_name?: string;
  recipient_email?: string;
  customer_name?: string;
  customer_email?: string;
  origin: string;
  destination: string;
  current_location: string;
  cargo_description?: string;
  goods_description?: string;
  weight?: string;
  status: "PENDING" | "IN_TRANSIT" | "PAUSED" | "RESUMED" | "DELIVERED";
  progress_percent?: number;
  estimated_delivery?: string;
  updated_at?: string;
  shipment_events?: ShipmentEvent[];
}

function TrackingResultContent() {
  const params = useParams();
  const router = useRouter();
  const rawCode = Array.isArray(params.code) ? params.code[0] : params.code || "";
  const trackingCode = decodeURIComponent(rawCode).trim().toUpperCase();

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [events, setEvents] = useState<ShipmentEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState(trackingCode);

  useEffect(() => {
    setSearchInput(trackingCode);
  }, [trackingCode]);

  const fetchShipment = useCallback(async () => {
    if (!trackingCode) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/track/${encodeURIComponent(trackingCode)}`,
        { cache: "no-store" }
      );
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !payload?.shipment) {
        setShipment(null);
        setEvents([]);
        setError(
          payload?.error ||
            `No shipment found for tracking number "${trackingCode}".`
        );
        setLoading(false);
        return;
      }

      const data = payload.shipment as Shipment;
      setShipment(data);
      const sortedEvents = [...(data.shipment_events || [])].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setEvents(sortedEvents);
    } catch {
      setShipment(null);
      setEvents([]);
      setError(`No shipment found for tracking number "${trackingCode}".`);
    } finally {
      setLoading(false);
    }
  }, [trackingCode]);

  useEffect(() => {
    fetchShipment();
  }, [fetchShipment]);

  useEffect(() => {
    if (!shipment?.id) return;

    const channel = supabase
      .channel(`shipment-live-${shipment.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shipments",
          filter: `id=eq.${shipment.id}`,
        },
        () => {
          fetchShipment();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "shipment_events",
          filter: `shipment_id=eq.${shipment.id}`,
        },
        () => {
          fetchShipment();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [shipment?.id, fetchShipment]);

  const handleNewSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  const isMoving =
    shipment?.status === "IN_TRANSIT" || shipment?.status === "RESUMED";
  const isPaused = shipment?.status === "PAUSED";
  const isDelivered = shipment?.status === "DELIVERED";

  const computedProgress = (() => {
    if (!shipment) return 0;
    if (shipment.status === "DELIVERED") return 100;
    if (typeof shipment.progress_percent === "number") {
      return Math.min(95, Math.max(8, shipment.progress_percent));
    }
    if (shipment.status === "PENDING") return 12;
    if (shipment.status === "PAUSED") return 54;
    if (shipment.status === "RESUMED") return 68;
    return 58;
  })();

  const statusMeta = {
    PENDING: {
      label: "Shipment Information Received",
      badgeClass: "bg-neutral-100 text-neutral-800 border-neutral-300",
      barClass: "bg-neutral-500",
    },
    IN_TRANSIT: {
      label: "In Transit — Moving to Destination",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
      barClass: "bg-emerald-600",
    },
    RESUMED: {
      label: "Transit Resumed — Moving to Destination",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
      barClass: "bg-emerald-600",
    },
    PAUSED: {
      label: "Shipment On Hold / Exception",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
      barClass: "bg-amber-500",
    },
    DELIVERED: {
      label: "Delivered",
      badgeClass: "bg-red-50 text-[#D40511] border-red-200",
      barClass: "bg-[#D40511]",
    },
  };

  const senderLabel =
    shipment?.sender_name || shipment?.customer_name || "Authorized Shipper";
  const recipientLabel =
    shipment?.recipient_name || shipment?.customer_name || "Recipient";
  const cargoLabel =
    shipment?.cargo_description || shipment?.goods_description || "Shipment";

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f5] text-neutral-900">
      <Header />

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-10 w-full flex-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-700 hover:text-[#D40511]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {BRAND.name} Home
          </Link>

          <form
            onSubmit={handleNewSearch}
            className="flex items-stretch bg-white border border-neutral-300 rounded-[3px] overflow-hidden w-full sm:w-80"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Track another number"
              className="flex-1 px-3 py-2 text-xs sm:text-sm focus:outline-none"
            />
            <button
              type="submit"
              className="bg-[#D40511] hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 cursor-pointer"
            >
              Track
            </button>
          </form>
        </div>

        {loading && (
          <div className="bg-white border border-neutral-200 rounded-[3px] p-10 text-center">
            <RefreshCw className="w-6 h-6 text-[#D40511] animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-neutral-700">
              Locating waybill <span className="font-bold">{trackingCode}</span>
              ...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-neutral-200 rounded-[3px] p-8 sm:p-10 text-center">
            <AlertTriangle className="w-8 h-8 text-[#D40511] mx-auto mb-3" />
            <h1 className="text-lg font-bold text-neutral-900">
              Tracking Record Not Found
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-md mx-auto">
              {error} Please verify the tracking code and try again.
            </p>
          </div>
        )}

        {!loading && shipment && (
          <div className="space-y-6">
            <section className="bg-white border border-neutral-200 rounded-[3px] shadow-sm overflow-hidden">
              <div className="bg-neutral-900 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-neutral-400 block">
                    Tracking Code
                  </span>
                  <h1 className="text-lg sm:text-xl font-bold tracking-wide text-[#FFCC00]">
                    {shipment.tracking_code}
                  </h1>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
                      statusMeta[shipment.status].badgeClass
                    }`}
                  >
                    {isMoving && (
                      <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                    )}
                    {statusMeta[shipment.status].label}
                  </span>

                  <button
                    type="button"
                    onClick={fetchShipment}
                    title="Refresh status"
                    className="p-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isPaused && (
                <div className="bg-amber-50 border-b border-amber-200 px-5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Transit Temporarily Paused:</span>{" "}
                    Movement is currently on hold at{" "}
                    <span className="font-semibold">
                      {shipment.current_location || "checkpoint facility"}
                    </span>
                    . Check the latest update below for details.
                  </div>
                </div>
              )}

              <div className="p-5 sm:p-7">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-neutral-800 mb-3">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span>{shipment.origin}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-right">
                    <span>{shipment.destination}</span>
                    <MapPin className="w-4 h-4 text-[#D40511] shrink-0" />
                  </div>
                </div>

                <div className="relative pt-6 pb-2">
                  <div
                    className="absolute top-0 -translate-x-1/2 transition-all duration-700 flex flex-col items-center"
                    style={{ left: `${computedProgress}%` }}
                  >
                    <div
                      className={`px-2 py-0.5 rounded text-[10px] font-bold text-white shadow flex items-center gap-1 whitespace-nowrap ${
                        isDelivered
                          ? "bg-[#D40511]"
                          : isPaused
                          ? "bg-amber-600"
                          : "bg-emerald-600"
                      }`}
                    >
                      {isDelivered ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Truck
                          className={`w-3 h-3 ${
                            isMoving ? "animate-bounce" : ""
                          }`}
                        />
                      )}
                      <span>
                        {isDelivered
                          ? "Arrived"
                          : isPaused
                          ? "On Hold"
                          : "En Route"}
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-2.5 bg-neutral-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-700 relative ${
                        statusMeta[shipment.status].barClass
                      }`}
                      style={{ width: `${computedProgress}%` }}
                    >
                      {isMoving && (
                        <span className="absolute inset-0 bg-white/30 animate-pulse" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="flex items-start gap-2">
                    <Navigation className="w-4 h-4 text-[#D40511] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-neutral-500 block">
                        Current Checkpoint
                      </span>
                      <span className="font-bold text-neutral-900 text-sm">
                        {shipment.current_location || shipment.origin}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Clock className="w-4 h-4 text-neutral-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-neutral-500 block">
                        Estimated Delivery
                      </span>
                      <span className="font-bold text-neutral-900 text-sm">
                        {shipment.estimated_delivery ||
                          "Scheduled Express Transit"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Package className="w-4 h-4 text-neutral-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-neutral-500 block">
                        Consignment
                      </span>
                      <span className="font-bold text-neutral-900 text-sm">
                        {cargoLabel}
                        {shipment.weight ? ` (${shipment.weight})` : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <section className="md:col-span-4 bg-white border border-neutral-200 rounded-[3px] p-5 h-fit">
                <h2 className="text-sm font-bold text-neutral-900 pb-3 border-b border-neutral-200">
                  Shipment Details
                </h2>
                <dl className="mt-3 space-y-3 text-xs">
                  <div>
                    <dt className="text-neutral-500">Sender</dt>
                    <dd className="font-semibold text-neutral-900 mt-0.5">
                      {senderLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Recipient</dt>
                    <dd className="font-semibold text-neutral-900 mt-0.5">
                      {recipientLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Origin</dt>
                    <dd className="font-semibold text-neutral-900 mt-0.5">
                      {shipment.origin}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Destination</dt>
                    <dd className="font-semibold text-neutral-900 mt-0.5">
                      {shipment.destination}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="md:col-span-8 bg-white border border-neutral-200 rounded-[3px] p-5">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                  <h2 className="text-sm font-bold text-neutral-900">
                    All Shipment Updates
                  </h2>
                  <span className="text-[11px] text-neutral-500">
                    Live Feed Enabled
                  </span>
                </div>

                {events.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-6">
                    Waybill registered. Initial transit scan will appear here
                    shortly.
                  </p>
                ) : (
                  <ol className="mt-4 relative border-l-2 border-neutral-200 ml-2.5 space-y-5">
                    {events.map((ev, index) => (
                      <li key={ev.id} className="pl-5 relative">
                        <span
                          className={`w-3 h-3 rounded-full absolute -left-[7px] top-1 border-2 border-white ${
                            index === 0 ? "bg-[#D40511]" : "bg-neutral-400"
                          }`}
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span className="text-xs sm:text-sm font-bold text-neutral-900">
                            {ev.description || ev.note || ev.status}
                          </span>
                          <span className="text-[11px] text-neutral-500 shrink-0">
                            {new Date(ev.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-600 mt-0.5">
                          {ev.location}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function TrackingResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f5f5f5] text-sm text-neutral-600">
          Loading shipment tracking...
        </div>
      }
    >
      <TrackingResultContent />
    </Suspense>
  );
}
