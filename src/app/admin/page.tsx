"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Trash2,
  ExternalLink,
  MapPin,
  RefreshCw,
  X,
  AlertTriangle,
} from "lucide-react";
import Header from "@/components/Header";
import { BRAND } from "@/lib/brand";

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
  updated_at: string;
}

type AdminAction = "START" | "STOP" | "RESUME" | "DELIVERED";

interface PendingCheckpointAction {
  shipmentId: string;
  action: AdminAction;
  location: string;
  note: string;
}

function generateCode(prefix: string) {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `${prefix.toUpperCase()}-${num}`;
}

const ACTION_CONFIG: Record<
  AdminAction,
  {
    label: string;
    status: Shipment["status"];
    defaultProgress: number;
    defaultNote: string;
  }
> = {
  START: {
    label: "Start Transit",
    status: "IN_TRANSIT",
    defaultProgress: 45,
    defaultNote: "Shipment departed origin and is moving toward destination.",
  },
  STOP: {
    label: "Stop / Hold Shipment",
    status: "PAUSED",
    defaultProgress: 54,
    defaultNote: "Shipment placed on temporary transit hold at checkpoint.",
  },
  RESUME: {
    label: "Resume Transit",
    status: "RESUMED",
    defaultProgress: 72,
    defaultNote: "Transit resumed; shipment is actively moving toward destination.",
  },
  DELIVERED: {
    label: "Mark Delivered",
    status: "DELIVERED",
    defaultProgress: 100,
    defaultNote: "Shipment delivered to final destination.",
  },
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Create form state
  const [trackingCode, setTrackingCode] = useState("");
  const [senderName, setSenderName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [cargoDescription, setCargoDescription] = useState("");
  const [weight, setWeight] = useState("");
  const [estimatedDelivery, setEstimatedDelivery] = useState("");

  // Inline live checkpoint editor state for Stop / Resume / Start
  const [pendingAction, setPendingAction] =
    useState<PendingCheckpointAction | null>(null);

  useEffect(() => {
    setTrackingCode((prev) => prev || generateCode(BRAND.trackingPrefix));
  }, []);

  const loadShipments = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg("");

      try {
        const res = await fetch("/api/shipments", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data?.error || "Failed to load shipments.");
          return;
        }
        setShipments(Array.isArray(data) ? data : data.shipments || []);
        if (isRefresh) {
          setFeedback("Shipments list refreshed.");
        }
      } catch {
        setErrorMsg("Could not connect to shipments API.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    loadShipments(false);
  }, [loadShipments]);

  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    const codeToUse = (trackingCode || generateCode(BRAND.trackingPrefix))
      .trim()
      .toUpperCase();

    setCreating(true);
    setFeedback("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracking_code: codeToUse,
          sender_name: senderName.trim(),
          recipient_name: recipientName.trim(),
          recipient_email: recipientEmail.trim() || null,
          origin: origin.trim(),
          destination: destination.trim(),
          current_location: origin.trim(),
          cargo_description: cargoDescription.trim(),
          weight: weight.trim() || null,
          estimated_delivery: estimatedDelivery.trim() || null,
          status: "IN_TRANSIT",
          progress_percent: 12,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not create shipment.");
        setCreating(false);
        return;
      }

      setFeedback(`Created waybill ${codeToUse}.`);
      setTrackingCode(generateCode(BRAND.trackingPrefix));
      setSenderName("");
      setRecipientName("");
      setRecipientEmail("");
      setOrigin("");
      setDestination("");
      setCargoDescription("");
      setWeight("");
      setEstimatedDelivery("");
      await loadShipments(false);
    } catch {
      setErrorMsg("Network error while creating shipment.");
    } finally {
      setCreating(false);
    }
  };

  const openCheckpointEditor = (shipment: Shipment, action: AdminAction) => {
    setErrorMsg("");
    setFeedback("");
    setConfirmDeleteId(null);
    const cfg = ACTION_CONFIG[action];
    setPendingAction({
      shipmentId: shipment.id,
      action,
      location:
        action === "DELIVERED"
          ? shipment.destination
          : shipment.current_location || shipment.origin,
      note: cfg.defaultNote,
    });
  };

  const submitStatusUpdate = async (
    shipment: Shipment,
    action: AdminAction,
    locationValue: string,
    noteValue: string
  ) => {
    const cleanLocation = locationValue.trim();
    if (!cleanLocation) {
      setErrorMsg("Please enter the current checkpoint city or facility.");
      return;
    }

    setBusyId(shipment.id);
    setFeedback("");
    setErrorMsg("");

    const cfg = ACTION_CONFIG[action];
    const nextProgress =
      action === "STOP"
        ? shipment.progress_percent ?? cfg.defaultProgress
        : cfg.defaultProgress;

    try {
      const res = await fetch(`/api/shipments/${shipment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          status: cfg.status,
          progress_percent: nextProgress,
          current_location: cleanLocation,
          description: noteValue.trim() || cfg.defaultNote,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Failed to update shipment status.");
        setBusyId(null);
        return;
      }

      setPendingAction(null);
      setFeedback(
        `Live update pushed for ${shipment.tracking_code}: ${cfg.status.replace(
          "_",
          " "
        )} at ${cleanLocation}.`
      );
      await loadShipments(false);
    } catch {
      setErrorMsg("Network error while updating shipment.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (shipment: Shipment) => {
    setBusyId(shipment.id);
    setFeedback("");
    setErrorMsg("");

    try {
      const res = await fetch(`/api/shipments/${shipment.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data?.error || "Could not delete shipment.");
        setBusyId(null);
        return;
      }
      setConfirmDeleteId(null);
      if (pendingAction?.shipmentId === shipment.id) {
        setPendingAction(null);
      }
      setFeedback(`Deleted waybill ${shipment.tracking_code}.`);
      await loadShipments(false);
    } catch {
      setErrorMsg("Network error while deleting shipment.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f5] text-neutral-900">
      <Header />

      <main className="max-w-6xl mx-auto px-4 py-6 sm:py-10 w-full flex-1 space-y-6 sm:space-y-8">
        {/* Top Desk Header (Refresh only, Sign Out lives in the menu bar when logged in as admin) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-neutral-200/90 rounded-xl p-5 sm:p-6 shadow-2xs">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D40511]">
              <span className="h-2 w-2 rounded-full bg-[#FFCC00] border border-amber-400" />
              {BRAND.name} Operations Desk
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-950 mt-1 break-words">
              Shipment Dispatch &amp; Live Motion Control
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadShipments(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#D40511] ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Status Feedback Alerts */}
        {feedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm px-4 py-3 rounded-xl font-medium">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-[#D40511] text-xs sm:text-sm px-4 py-3 rounded-xl font-medium">
            {errorMsg}
          </div>
        )}

        {/* Create New Shipment Card */}
        <section className="bg-white border border-neutral-200/90 rounded-xl p-5 sm:p-6 shadow-2xs">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-neutral-950 mb-4 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#FFCC00]/40 text-[#D40511]">
              <Plus className="w-4 h-4" />
            </span>
            <span>Create New Waybill</span>
          </h2>

          <form
            onSubmit={handleCreateShipment}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs sm:text-sm"
          >
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Tracking Code
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder={`${BRAND.trackingPrefix}-123456`}
                  className="flex-1 min-w-0 px-3 py-2 border border-neutral-300 rounded-lg uppercase font-semibold bg-white focus:outline-none focus:border-[#D40511]"
                  required
                />
                <button
                  type="button"
                  onClick={() =>
                    setTrackingCode(generateCode(BRAND.trackingPrefix))
                  }
                  className="px-3 py-2 border border-neutral-300 rounded-lg text-xs font-semibold hover:bg-neutral-50 transition-colors cursor-pointer shrink-0"
                >
                  New
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Sender Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g., Apex Global Supply"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Recipient Name
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g., Jordan Vance"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Recipient Email (Optional)
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="recipient@example.com"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Origin City / Hub
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g., Houston, TX"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Destination City / Hub
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g., Chicago, IL"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Cargo Description
              </label>
              <input
                type="text"
                value={cargoDescription}
                onChange={(e) => setCargoDescription(e.target.value)}
                placeholder="e.g., Commercial Electronics Pallet"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Weight (Optional)
              </label>
              <input
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="e.g., 18.5 kg"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                Estimated Delivery (Optional)
              </label>
              <input
                type="text"
                value={estimatedDelivery}
                onChange={(e) => setEstimatedDelivery(e.target.value)}
                placeholder="e.g., Dec 15, 2026 by 5:00 PM"
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-[#D40511]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 pt-1">
              <button
                type="submit"
                disabled={creating}
                className="w-full sm:w-auto bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                {creating ? "Creating Waybill..." : "Create Shipment"}
              </button>
            </div>
          </form>
        </section>

        {/* Active Shipments List */}
        <section className="space-y-4">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-neutral-950">
            Active &amp; Recent Shipments ({shipments.length})
          </h2>

          {loading ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-600">
              Loading shipments...
            </div>
          ) : shipments.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-600">
              No shipments created yet. Use the form above to generate your first
              tracking code.
            </div>
          ) : (
            <div className="space-y-4">
              {shipments.map((s) => {
                const isBusy = busyId === s.id;
                const cargoLabel =
                  s.cargo_description || s.goods_description || "";
                const isEditingThis = pendingAction?.shipmentId === s.id;
                const isConfirmingDelete = confirmDeleteId === s.id;

                return (
                  <div
                    key={s.id}
                    className="bg-white border border-neutral-200/90 hover:border-neutral-300 rounded-xl p-4 sm:p-5 shadow-2xs transition-colors space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-neutral-100">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm sm:text-base font-extrabold text-neutral-950 tracking-tight">
                            {s.tracking_code}
                          </span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200">
                            {s.status.replace("_", " ")}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFCC00]/35 text-neutral-950 border border-[#FFCC00]/80">
                            <MapPin className="w-3 h-3 text-[#D40511] shrink-0" />
                            <span className="break-words">
                              Live Checkpoint: {s.current_location || s.origin}
                            </span>
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-neutral-700 break-words">
                          {s.origin} →{" "}
                          <span className="font-semibold text-neutral-950">
                            {s.destination}
                          </span>
                          {cargoLabel ? ` • ${cargoLabel}` : ""}
                        </p>
                      </div>

                      <Link
                        href={`/track/${encodeURIComponent(s.tracking_code)}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#D40511] hover:underline shrink-0 whitespace-nowrap"
                      >
                        <span>View Live Customer Page</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {/* Transit / Hold / Resume / Delivered + Delete Warning Trigger */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-semibold">
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openCheckpointEditor(s, "START")}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
                        >
                          <Play className="w-3.5 h-3.5 shrink-0" />
                          <span>Start Transit</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openCheckpointEditor(s, "STOP")}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFCC00] hover:bg-amber-400 text-neutral-950 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
                        >
                          <Pause className="w-3.5 h-3.5 shrink-0" />
                          <span>Stop / Hold</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openCheckpointEditor(s, "RESUME")}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>Resume</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            submitStatusUpdate(
                              s,
                              "DELIVERED",
                              s.destination,
                              ACTION_CONFIG.DELIVERED.defaultNote
                            )
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D40511] hover:bg-[#b5040e] text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Delivered</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setPendingAction(null);
                          setConfirmDeleteId((prev) =>
                            prev === s.id ? null : s.id
                          );
                        }}
                        aria-label={`Delete ${s.tracking_code}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-100 text-[#D40511] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Delete</span>
                      </button>
                    </div>

                    {/* Delete Warning Box: Cancel or Proceed */}
                    {isConfirmingDelete && (
                      <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 text-xs text-red-950">
                          <AlertTriangle className="w-4 h-4 text-[#D40511] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">
                              Do you want to delete shipment {s.tracking_code}?
                            </p>
                            <p className="text-red-800/90 mt-0.5">
                              This will permanently remove the shipment and its
                              tracking history.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(s)}
                            className="px-4 py-2 rounded-lg bg-[#D40511] hover:bg-[#b5040e] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? "Deleting..." : "Proceed"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Live Checkpoint Location & Note Drawer when Stop / Resume / Start is clicked */}
                    {isEditingThis && pendingAction && (
                      <div className="bg-amber-50/70 border border-[#FFCC00] rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wide text-[#D40511]">
                            {ACTION_CONFIG[pendingAction.action].label} — Enter
                            Live Checkpoint Update
                          </span>
                          <button
                            type="button"
                            onClick={() => setPendingAction(null)}
                            className="text-neutral-600 hover:text-neutral-900 cursor-pointer shrink-0"
                            aria-label="Cancel checkpoint update"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-bold text-neutral-800 mb-1">
                              Current Checkpoint City / Facility *
                            </label>
                            <input
                              type="text"
                              autoFocus
                              value={pendingAction.location}
                              onChange={(e) =>
                                setPendingAction({
                                  ...pendingAction,
                                  location: e.target.value,
                                })
                              }
                              placeholder="e.g., Miami Sorting Hub, FL"
                              className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#D40511]"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-neutral-800 mb-1">
                              Live Update Message / Reason
                            </label>
                            <input
                              type="text"
                              value={pendingAction.note}
                              onChange={(e) =>
                                setPendingAction({
                                  ...pendingAction,
                                  note: e.target.value,
                                })
                              }
                              placeholder="e.g., Customs clearance hold / Departed hub"
                              className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#D40511]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              submitStatusUpdate(
                                s,
                                pendingAction.action,
                                pendingAction.location,
                                pendingAction.note
                              )
                            }
                            className="bg-[#D40511] hover:bg-[#b5040e] disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-lg cursor-pointer"
                          >
                            {isBusy
                              ? "Updating..."
                              : "Confirm & Push Live Update"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingAction(null)}
                            className="px-3 py-2 text-xs font-semibold text-neutral-700 hover:text-neutral-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
