"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { apiClient } from "@/lib/api-client";
import { trackPlanInterest, validatePromoCode } from "@/lib/growth-api";
import { PropertyDetail } from "@/types/property";
import { formatCurrency, getActiveRazorpayKeyId, loadRazorpayScript } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  X,
  Phone,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Tag,
  MessageCircle,
  AlertCircle,
} from "lucide-react";

interface TenantPgPlanStatus {
  hasActivePlan: boolean;
  planCode?: string | null;
  planName?: string | null;
  totalQuota: number;
  usedContacts: number;
  remainingContacts: number;
}

interface UnlockedContactResponse {
  id: string;
  propertyId: string;
  ownerName: string;
  ownerPhone: string;
  unlockedAt?: string;
}

interface PgContactUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: PropertyDetail;
  onUnlocked?: (contact: UnlockedContactResponse) => void;
}

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export function PgContactUnlockModal({
  isOpen,
  onClose,
  property,
  onUnlocked,
}: PgContactUnlockModalProps) {
  const { user } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessingCode, setIsProcessingCode] = useState<string | null>(null);
  const [planStatus, setPlanStatus] = useState<TenantPgPlanStatus | null>(null);
  const [unlockedContact, setUnlockedContact] = useState<UnlockedContactResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  const checkEligibilityAndUnlock = useCallback(async () => {
    if (!property?.id) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [contactRes, statusRes] = await Promise.all([
        apiClient
          .get<{ contactUnlocked: boolean }>(`/tenant/properties/${property.id}/contact-status`)
          .catch(() => ({ data: { contactUnlocked: false } })),
        apiClient
          .get<TenantPgPlanStatus>("/tenant/pg-plan-status")
          .catch(() => ({
            data: {
              hasActivePlan: false,
              totalQuota: 0,
              usedContacts: 0,
              remainingContacts: 0,
            } as TenantPgPlanStatus,
          })),
      ]);

      const status = statusRes.data;
      setPlanStatus(status);

      const isAlreadyUnlocked = contactRes.data?.contactUnlocked === true;
      if (isAlreadyUnlocked || (status?.hasActivePlan && status.remainingContacts > 0)) {
        const unlockRes = await apiClient.post<UnlockedContactResponse>(
          `/tenant/properties/${property.id}/unlock-contact`
        );
        setUnlockedContact(unlockRes.data);
        onUnlocked?.(unlockRes.data);
        const refreshed = await apiClient
          .get<TenantPgPlanStatus>("/tenant/pg-plan-status")
          .catch(() => null);
        if (refreshed?.data) setPlanStatus(refreshed.data);
      } else {
        trackPlanInterest({
          planCode: "PG_FREEDOM",
          propertyId: property.id,
          audience: "TENANT",
          eventType: "PLAN_VIEWED",
        });
      }
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message ||
          "Unable to verify your contact unlock status. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [property?.id, onUnlocked]);

  useEffect(() => {
    if (isOpen) {
      checkEligibilityAndUnlock();
    } else {
      setUnlockedContact(null);
      setErrorMessage(null);
    }
  }, [isOpen, checkEligibilityAndUnlock]);

  const handleApplyPromo = async () => {
    const raw = promoInput.trim().toUpperCase();
    if (!raw) {
      setPromoFeedback({ text: "Enter a promo code to apply.", isError: true });
      return;
    }
    setIsValidatingPromo(true);
    setPromoFeedback(null);
    try {
      const res = await validatePromoCode({
        code: raw,
        scope: "PG_PLAN",
        planCode: "PG_FREEDOM",
        orderAmount: 299,
      });
      if (res.valid) {
        setAppliedPromoCode(res.code);
        setPromoFeedback({
          text: `${res.code} will be applied at checkout`,
          isError: false,
        });
      } else {
        setAppliedPromoCode(null);
        setPromoFeedback({ text: res.message || "Invalid promo code.", isError: true });
      }
    } catch (err: any) {
      setAppliedPromoCode(null);
      setPromoFeedback({
        text: err?.response?.data?.message || "Invalid or expired promo code.",
        isError: true,
      });
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleSubscribe = async (planCode: "PG_FREEDOM" | "PG_RELAX", planName: string) => {
    if (isProcessingCode) return;
    setIsProcessingCode(planCode);
    setErrorMessage(null);

    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        throw new Error("Unable to load Razorpay gateway. Check your internet connection.");
      }

      const checkoutRes = await apiClient.post<{
        orderId: string;
        amountInPaise: number;
        amountInRupees: number;
        currency: string;
        keyId: string;
        planCode: string;
        planName: string;
      }>("/owner/subscriptions/checkout", {
        planCode,
        useWalletCash: planCode === "PG_RELAX",
        ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
      });

      const checkout = checkoutRes.data;
      const razorpayKey = getActiveRazorpayKeyId(checkout?.keyId);

      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: razorpayKey,
          amount: checkout.amountInPaise,
          currency: checkout.currency || "INR",
          order_id: checkout.orderId,
          name: "KEYRA",
          description: `${planName} • PG & Flatmates Contact Access`,
          prefill: {
            name: user?.fullName || "",
            contact: user?.phoneNumber || "",
            email: user?.email || "",
          },
          theme: { color: "#0F1E36" },
          modal: {
            ondismiss: async () => {
              trackPlanInterest({
                planCode,
                propertyId: property.id,
                audience: "TENANT",
                eventType: "CHECKOUT_DROPPED",
              });
              await apiClient
                .post(`/owner/subscriptions/checkout/${checkout.orderId}/cancel`)
                .catch(() => {});
              reject(new Error("CANCELLED"));
            },
          },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id?: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiClient.post("/owner/subscriptions/verify", {
                orderId: response.razorpay_order_id || checkout.orderId,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              });

              const unlockRes = await apiClient.post<UnlockedContactResponse>(
                `/tenant/properties/${property.id}/unlock-contact`
              );
              setUnlockedContact(unlockRes.data);
              onUnlocked?.(unlockRes.data);

              const refreshed = await apiClient
                .get<TenantPgPlanStatus>("/tenant/pg-plan-status")
                .catch(() => null);
              if (refreshed?.data) setPlanStatus(refreshed.data);

              resolve();
            } catch (verifyErr) {
              reject(verifyErr);
            }
          },
        });

        rzp.on("payment.failed", (resp: any) => {
          reject(
            new Error(resp?.error?.description || "Payment declined. No charges deducted.")
          );
        });
        rzp.open();
      });
    } catch (err: any) {
      if (err?.message !== "CANCELLED") {
        setErrorMessage(
          err?.response?.data?.message || err?.message || "Payment failed. Please try again."
        );
      }
    } finally {
      setIsProcessingCode(null);
    }
  };

  if (!isOpen) return null;

  const ownerPhone = unlockedContact?.ownerPhone || "+91 9699720798";
  const digitsOnly = ownerPhone.replace(/\D/g, "");
  const waPhone = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
        <button
          onClick={onClose}
          aria-label="Exit"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
            <Loader2 className="h-8 w-8 animate-spin text-[#0F1E36]" />
            <p className="text-sm font-semibold">Checking plan & contact access...</p>
          </div>
        ) : unlockedContact ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0F1E36]">
                  Verified Contact Unlocked
                </h3>
                <p className="text-xs font-semibold text-emerald-700">
                  {planStatus?.hasActivePlan
                    ? `${planStatus.remainingContacts} contacts remaining on ${planStatus.planName || "Active Plan"}`
                    : "Saved to your Unlocked Contacts"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div>
                <p className="text-sm font-bold text-[#0F1E36]">{property.title}</p>
                <p className="text-xs text-slate-500">{property.address}</p>
              </div>
              <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase font-bold text-slate-400">Owner / Host</p>
                  <p className="text-base font-extrabold text-[#0F1E36]">
                    {unlockedContact.ownerName || "Property Host"}
                  </p>
                  <p className="text-sm font-bold text-[#006A61] mt-0.5">{ownerPhone}</p>
                </div>
                <ShieldCheck className="h-7 w-7 text-emerald-600 shrink-0" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <a
                href={`tel:${ownerPhone.replace(/\s+/g, "")}`}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#0F1E36] px-4 py-3 text-sm font-bold text-white hover:bg-[#1a2f52]"
              >
                <Phone className="h-4 w-4" /> Call Owner
              </a>
              <a
                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                  `Hi, I saw "${property.title}" on KEYRA and would like to connect.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white hover:opacity-95"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>

            <Button variant="outline" onClick={onClose} className="w-full font-bold">
              Done
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="font-heading text-lg font-extrabold text-[#0F1E36]">
                Get Owner Contact Number
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Choose a PG & Flatmates plan to unlock direct owner phone numbers with 0% brokerage.
              </p>
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Promo code bar */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Have a promo code? (optional)"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs font-semibold uppercase"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleApplyPromo}
                  disabled={isValidatingPromo}
                  className="text-xs font-bold"
                >
                  {isValidatingPromo ? "..." : "Apply"}
                </Button>
              </div>
              {promoFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    promoFeedback.isError ? "text-red-600" : "text-emerald-700"
                  }`}
                >
                  {promoFeedback.text}
                </p>
              )}
            </div>

            {/* Freedom Plan Card */}
            <div className="rounded-xl border border-emerald-200 overflow-hidden bg-white shadow-sm">
              <div className="bg-[#0D9488] px-4 py-2.5 flex items-center justify-between text-white">
                <span className="font-bold text-sm">Freedom Plan</span>
                <span className="font-extrabold text-base">{formatCurrency(299)}</span>
              </div>
              <div className="p-4 space-y-3">
                <ul className="text-xs text-slate-700 space-y-1">
                  <li>• Up to 25 Verified Owner Contact Numbers</li>
                  <li>• Relocation & Packer-Mover assistance on call</li>
                  <li>• Instant PG / Flatmate alerts</li>
                </ul>
                <Button
                  variant="gold"
                  onClick={() => handleSubscribe("PG_FREEDOM", "Freedom Plan")}
                  disabled={isProcessingCode !== null}
                  className="w-full font-bold text-xs h-10"
                >
                  {isProcessingCode === "PG_FREEDOM" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening Razorpay...
                    </>
                  ) : (
                    "Pay ₹299 with Razorpay & Unlock"
                  )}
                </Button>
              </div>
            </div>

            {/* Relax Plan Card */}
            <div className="rounded-xl border border-sky-200 overflow-hidden bg-white shadow-sm">
              <div className="bg-[#0369A1] px-4 py-2.5 flex items-center justify-between text-white">
                <span className="font-bold text-sm">Relax Plan</span>
                <span className="font-extrabold text-base">{formatCurrency(1999)}</span>
              </div>
              <div className="p-4 space-y-3">
                <ul className="text-xs text-slate-700 space-y-1">
                  <li>• Up to 50 Verified Owner Contact Numbers</li>
                  <li>• Personal Assistant & Rent Negotiation</li>
                  <li>• KEYRA Wallet Cash eligible (up to ₹500 off)</li>
                </ul>
                <Button
                  onClick={() => handleSubscribe("PG_RELAX", "Relax Plan")}
                  disabled={isProcessingCode !== null}
                  className="w-full bg-[#0F1E36] hover:bg-[#1a2f52] text-white font-bold text-xs h-10"
                >
                  {isProcessingCode === "PG_RELAX" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening Razorpay...
                    </>
                  ) : (
                    "Pay ₹1,999 with Razorpay & Unlock"
                  )}
                </Button>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="w-full font-bold text-slate-600"
            >
              Exit
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
