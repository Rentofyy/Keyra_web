"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { apiClient } from "@/lib/api-client";
import { trackPlanInterest } from "@/lib/growth-api";
import {
  PropertyDetail,
  PropertyFinalizationData,
  FinalizationCheckoutData,
  FinalizationInitiatePayload,
  FinalizationVerifyPayload,
} from "@/types/property";
import { formatCurrency, getActiveRazorpayKeyId, loadRazorpayScript } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  X,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  BadgeCheck,
  ArrowRight,
  PhoneCall,
  Wallet,
  RefreshCw,
  Scale,
  Headphones,
  KeyRound,
  Wrench,
} from "lucide-react";

interface PropertyFinalizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: PropertyDetail;
  onSuccess?: (data: PropertyFinalizationData) => void;
}

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export function PropertyFinalizationModal({
  isOpen,
  onClose,
  property,
  onSuccess,
}: PropertyFinalizationModalProps) {
  const { user } = useAuthStore();
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isInitiating, setIsInitiating] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [useWallet, setUseWallet] = useState(true);
  const [isLegacyMode, setIsLegacyMode] = useState(false);

  const [finalizationData, setFinalizationData] = useState<PropertyFinalizationData | null>(null);
  const [checkoutData, setCheckoutData] = useState<FinalizationCheckoutData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingVerificationPayload, setPendingVerificationPayload] = useState<FinalizationVerifyPayload | null>(null);
  const [preferredMoveInDate, setPreferredMoveInDate] = useState<string>("");
  const [requestNotes, setRequestNotes] = useState<string>("");
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState<string>("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const trackedPlanViewRef = useRef(false);

  const rent = property.monthlyRent || property.rentAmount || 0;
  const deposit = property.securityDeposit || property.depositAmount || 0;

  const storageKey = `keyra_pending_finalization_${property.id}`;

  // Initiate or refresh server-calculated checkout order & wallet breakdown
  const fetchCheckoutCalculation = useCallback(
    async (walletPreference: boolean, promoOverride?: string | null) => {
      setIsInitiating(true);
      setErrorMessage(null);
      const effectivePromo = promoOverride !== undefined ? promoOverride : appliedPromoCode;
      try {
        const payload: FinalizationInitiatePayload = {
          useWallet: walletPreference,
          walletOnly: false,
          promoCode: effectivePromo || undefined,
        };
        const res = await apiClient.post<FinalizationCheckoutData>(
          `/tenant/properties/${property.id}/finalize/initiate`,
          payload
        );
        setCheckoutData(res.data);
        setIsLegacyMode(false);
        if (res.data?.promoCode && (res.data?.promoDiscount ?? 0) > 0) {
          setAppliedPromoCode(res.data.promoCode);
          setPromoFeedback({
            text: `${res.data.promoCode} applied (-₹${res.data.promoDiscount?.toLocaleString("en-IN")})`,
            isError: false,
          });
        }
      } catch (err: any) {
        console.error("Failed to initiate property finalization checkout:", err);
        if (effectivePromo) {
          setAppliedPromoCode(null);
          setPromoFeedback({
            text: err.response?.data?.message || "Invalid promo code.",
            isError: true,
          });
          return;
        }
        if (err.response?.status === 404) {
          // Backend is running legacy single-phase API (e.g. deployed Cloud Run container)
          // Gracefully initialize standard ₹9,999 checkout state for backwards-compatibility
          const validKey = getActiveRazorpayKeyId();
          setCheckoutData({
            orderId: `ORD-KEYRA-${property.id.substring(0, 8)}`,
            amountInPaise: 999900,
            amountInRupees: 9999,
            currency: "INR",
            keyId: validKey,
            planCode: "KEYRA_SERVICE_FEE",
            planName: "KEYRA Service & Deal Closure Fee (₹9,999)",
            originalFee: 9999,
            walletDiscount: 0,
            gatewayPayable: 9999,
            remainingWalletBalance: 0,
            propertyId: property.id,
            propertyTitle: property.title,
            isWalletOnly: false,
          });
          setIsLegacyMode(true);
        } else {
          setErrorMessage(
            err.response?.data?.message || "Failed to calculate deal closure fee. Please refresh and try again."
          );
        }
      } finally {
        setIsInitiating(false);
      }
    },
    [property.id, property.title, appliedPromoCode]
  );

  // Check existing finalization status on open
  useEffect(() => {
    if (!isOpen || !property.id) return;

    let isMounted = true;
    setIsLoadingStatus(true);
    setErrorMessage(null);

    // Check for any unverified payment payload saved in sessionStorage (e.g. from lost network)
    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          setPendingVerificationPayload(JSON.parse(saved));
        }
      } catch (e) {
        // Ignore session storage parse error
      }
    }

    apiClient
      .get<PropertyFinalizationData>(`/tenant/properties/${property.id}/finalization-status`)
      .then((res) => {
        if (!isMounted) return;
        const data = res.data;
        if (data && data.status === "COMPLETED") {
          setFinalizationData(data);
          if (typeof window !== "undefined") {
            sessionStorage.removeItem(storageKey);
          }
        } else if (data && data.requiresApproval && !data.canPayNow) {
          setFinalizationData(data);
          setCheckoutData(null);
        } else {
          setFinalizationData(data || null);
          if (!trackedPlanViewRef.current) {
            trackedPlanViewRef.current = true;
            trackPlanInterest({
              planCode: "TENANT_FINALIZATION",
              propertyId: property.id,
              audience: "TENANT",
              eventType: "PLAN_VIEWED",
            });
          }
          fetchCheckoutCalculation(true);
        }
      })
      .catch(() => {
        if (isMounted) {
          setFinalizationData(null);
          fetchCheckoutCalculation(true);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingStatus(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, property.id, fetchCheckoutCalculation, storageKey]);

  const handleToggleWallet = (enabled: boolean) => {
    setUseWallet(enabled);
    fetchCheckoutCalculation(enabled);
  };

  const handleRequestApproval = async () => {
    if (isSubmittingRequest) return;
    setIsSubmittingRequest(true);
    setErrorMessage(null);
    try {
      const payload: Record<string, string> = {};
      if (preferredMoveInDate) payload.preferredMoveInDate = preferredMoveInDate;
      if (requestNotes.trim()) payload.notes = requestNotes.trim();
      const res = await apiClient.post<PropertyFinalizationData>(
        `/tenant/properties/${property.id}/finalize/request`,
        Object.keys(payload).length > 0 ? payload : undefined
      );
      setFinalizationData(res.data);
      if (res.data?.canPayNow) {
        await fetchCheckoutCalculation(useWallet);
      }
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || "Failed to submit finalization request. Please try again."
      );
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const refreshApprovalStatus = useCallback(
    async (silent = false) => {
      if (isRefreshingStatus) return;
      setIsRefreshingStatus(true);
      if (!silent) {
        setErrorMessage(null);
        setStatusFeedback(null);
      }
      try {
        const res = await apiClient.get<PropertyFinalizationData>(
          `/tenant/properties/${property.id}/finalization-status`
        );
        setFinalizationData(res.data);
        if (res.data?.canPayNow) {
          setStatusFeedback("Approved! Your 24-hour ₹9,999 payment window is now open.");
          await fetchCheckoutCalculation(useWallet);
        } else if (
          !silent &&
          (res.data?.status === "APPROVAL_PENDING" ||
            res.data?.dealStatus === "APPROVAL_PENDING")
        ) {
          setStatusFeedback(
            "Still under review — admin is confirming availability with the owner."
          );
        }
      } catch (err: any) {
        if (!silent) {
          setErrorMessage(err.response?.data?.message || "Could not refresh status.");
        }
      } finally {
        setIsRefreshingStatus(false);
      }
    },
    [fetchCheckoutCalculation, isRefreshingStatus, property.id, useWallet]
  );

  // Auto-poll every 15s while modal is open in APPROVAL_PENDING state
  useEffect(() => {
    const isPending =
      isOpen &&
      (finalizationData?.status === "APPROVAL_PENDING" ||
        finalizationData?.dealStatus === "APPROVAL_PENDING");
    if (!isPending) return;

    const timer = setInterval(() => {
      refreshApprovalStatus(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [isOpen, finalizationData?.status, finalizationData?.dealStatus, refreshApprovalStatus]);


  // Perform authoritative backend verification
  const executeBackendVerification = async (verifyPayload: FinalizationVerifyPayload) => {
    setIsProcessingPayment(true);
    setErrorMessage(null);

    // Save pending payload to sessionStorage for lost-response recovery
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(verifyPayload));
      } catch (e) {
        // Ignore storage write error
      }
    }

    try {
      const res = await apiClient.post<PropertyFinalizationData>(
        `/tenant/properties/${property.id}/finalize/verify`,
        verifyPayload
      );

      if (res.data && res.data.status === "COMPLETED") {
        setFinalizationData(res.data);
        setPendingVerificationPayload(null);
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(storageKey);
        }
        if (onSuccess) onSuccess(res.data);
      } else {
        throw new Error("Finalization status could not be confirmed. Please click 'Retry Verification'.");
      }
    } catch (err: any) {
      console.error("Backend finalization payment verification failed:", err);
      const detail = err.response?.data?.message || err.message || "Payment verification failed. Please retry.";
      setErrorMessage(detail);
      setPendingVerificationPayload(verifyPayload);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleProceedToPayment = async () => {
    if (!checkoutData || isProcessingPayment || isInitiating) return;

    setErrorMessage(null);

    // Case 1: Authoritative Wallet-Only Settlement (0.00 gateway payable)
    if (checkoutData.isWalletOnly) {
      await executeBackendVerification({
        orderId: checkoutData.orderId,
        walletOnly: true,
      });
      return;
    }

    // Case 2: Gateway Payment (Razorpay checkout)
    setIsProcessingPayment(true);

    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        throw new Error("Unable to load Razorpay payment gateway. Please check your internet connection and retry.");
      }

      if (!checkoutData.orderId || !checkoutData.orderId.startsWith("order_")) {
        throw new Error("Unable to create secure payment order with Razorpay. Please refresh and try again.");
      }

      const razorpayKey = getActiveRazorpayKeyId(checkoutData.keyId);

      const logoUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/images/keyra-logo.png`
          : undefined;

      const options: any = {
        key: razorpayKey,
        amount: checkoutData.amountInPaise,
        currency: checkoutData.currency || "INR",
        name: "KEYRA",
        description: "KEYRA Service & Deal Closure Fee",
        image: logoUrl,
        order_id: checkoutData.orderId,
        prefill: {
          name: user?.fullName || "Valued Customer",
          email: user?.email || "customer@keyra.in",
          contact: user?.phoneNumber || "",
        },
        theme: {
          color: "#060C18",
        },
        handler: async (response: {
          razorpay_order_id?: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          if (isLegacyMode) {
            // Direct finalization against legacy Cloud Run backend
            try {
              const res = await apiClient.post<PropertyFinalizationData>(
                `/tenant/properties/${property.id}/finalize`
              );
              setFinalizationData(res.data);
              if (onSuccess) onSuccess(res.data);
            } catch (err: any) {
              setErrorMessage(err.response?.data?.message || "Payment verification failed.");
            } finally {
              setIsProcessingPayment(false);
            }
          } else {
            // Authoritative cryptographic verification with Spring Boot
            await executeBackendVerification({
              orderId: response.razorpay_order_id || checkoutData.orderId,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              walletOnly: false,
            });
          }
        },
        modal: {
          ondismiss: () => {
            // User closed Razorpay dialog without paying
            trackPlanInterest({
              planCode: "TENANT_FINALIZATION",
              propertyId: property.id,
              audience: "TENANT",
              eventType: "CHECKOUT_DROPPED",
            });
            setIsProcessingPayment(false);
          },
        },
      };


      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp: any) => {
        setErrorMessage(resp.error?.description || "Payment failed at bank. You can retry with another method.");
        setIsProcessingPayment(false);
      });
      rzp.open();
    } catch (err: any) {
      if (isLegacyMode) {
        // Direct test finalization in legacy dev mode when test gateway key is used
        try {
          const res = await apiClient.post<PropertyFinalizationData>(
            `/tenant/properties/${property.id}/finalize`
          );
          setFinalizationData(res.data);
          if (onSuccess) onSuccess(res.data);
        } catch (apiErr: any) {
          setErrorMessage(apiErr.response?.data?.message || "Finalization failed.");
        } finally {
          setIsProcessingPayment(false);
        }
      } else {
        // Insecure fallback completely removed for two-phase flow
        setErrorMessage(err.message || "Failed to initialize payment gateway. Please click retry.");
        setIsProcessingPayment(false);
      }
    }
  };

  const handleRetryVerification = async () => {
    if (!pendingVerificationPayload) return;
    await executeBackendVerification(pendingVerificationPayload);
  };

  const handleCancelPendingCheckout = async () => {
    if (!checkoutData?.orderId || isLegacyMode) return;
    try {
      await apiClient.post(
        `/tenant/properties/${property.id}/finalize/cancel?orderId=${checkoutData.orderId}`
      );
    } catch (e) {
      console.warn("Failed to cancel pending checkout:", e);
    }
  };

  const handleClose = () => {
    // If pending payment was initiated but not completed, release wallet funds
    if (checkoutData?.orderId && finalizationData?.status !== "COMPLETED") {
      handleCancelPendingCheckout();
    }
    onClose();
  };

  if (!isOpen) return null;

  const isAlreadyCompleted = finalizationData?.status === "COMPLETED";

  const standardBrokerage = rent > 0 ? rent * 1.5 : 0;
  const baseClosureFee = checkoutData?.originalFee ?? 9999;
  const effectivePayableFee = checkoutData?.gatewayPayable ?? baseClosureFee;
  const guaranteedSavings =
    standardBrokerage > effectivePayableFee
      ? Math.round(standardBrokerage - effectivePayableFee)
      : 0;
  const savingsPercent =
    standardBrokerage > 0 && guaranteedSavings > 0
      ? Math.min(99, Math.max(1, Math.round((guaranteedSavings / standardBrokerage) * 100)))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in-50">
      <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 sm:p-8 shadow-elevated border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        {isLoadingStatus ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-4">
            <Loader2 className="h-10 w-10 text-[#C5A059] animate-spin" />
            <p className="text-sm font-medium text-slate-600">Verifying property finalization status...</p>
          </div>
        ) : isAlreadyCompleted ? (
          /* Success / Active Pass View */
          <div className="space-y-6">
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#006A61] bg-[#E6F5F3] px-3 py-1 rounded-full">
                Deal Closure Pass Active
              </span>
              <h3 className="font-heading text-2xl font-extrabold text-[#060C18] mt-2">
                Property Finalization Confirmed
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                You have successfully secured this home with KEYRA Assisted Deal Closure. This property is now reserved for you and removed from the live inventory.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500">Property</span>
                <span className="font-bold text-slate-800 text-right">{property.title}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500">Inventory Status</span>
                <span className="font-bold text-[#006A61] flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Finalized & Reserved
                </span>
              </div>
              {finalizationData?.dealId && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Deal ID</span>
                  <span className="font-mono font-semibold text-slate-800">{finalizationData.dealId}</span>
                </div>
              )}
              {finalizationData?.orderId && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Order Reference</span>
                  <span className="font-mono font-semibold text-slate-800">{finalizationData.orderId}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-extrabold text-base text-[#006A61]">₹9,999</span>
              </div>
            </div>

            {/* Next Steps Card */}
            <div className="rounded-2xl border border-[#006A61]/30 bg-[#E6F5F3]/50 p-4 space-y-2">
              <h4 className="font-heading text-sm font-bold text-[#006A61] flex items-center gap-2">
                <PhoneCall className="h-4 w-4" /> Next Steps: Dedicated Executive Contact
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">
                A dedicated KEYRA closure executive has been assigned to your deal. They will contact you at{" "}
                <span className="font-semibold text-slate-900">{user?.phoneNumber || "your registered number"}</span> within 2 hours to coordinate your move-in schedule and key handover inspection.
              </p>
            </div>

            <Button
              variant="gold"
              onClick={handleClose}
              className="w-full justify-center h-12 text-sm font-bold shadow-gold"
            >
              Done & Return to Property
            </Button>
          </div>
        ) : (
          /* Purchase Finalization Flow */
          <div className="space-y-6">
            {/* Header */}
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#060C18] to-[#0A1528] text-[#C5A059] shadow-md">
                <Sparkles className="h-7 w-7" />
              </div>
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6A24] bg-[#F4EBD9] px-2.5 py-0.5 rounded-full">
                  Mandatory Deal Closure Fee
                </span>
                {guaranteedSavings > 0 && (
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    SAVE {formatCurrency(guaranteedSavings)}
                  </span>
                )}
              </div>
              <h3 className="font-heading text-2xl font-extrabold text-[#060C18]">
                Finalize Property
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                One-time fee to lock and finalize your property on KEYRA. Covers dedicated move-in coordination, documented key handover audit, verified owners, and post move-in issue support.
              </p>
            </div>

            {/* Error Message & Retry */}
            {errorMessage && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 border border-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="flex-1">{errorMessage}</span>
              </div>
            )}

            {/* Lost Response / Pending Verification Banner */}
            {pendingVerificationPayload && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-amber-600 shrink-0 animate-spin" />
                  <span>Unconfirmed payment detected. Click to re-verify without re-paying.</span>
                </div>
                <button
                  onClick={handleRetryVerification}
                  disabled={isProcessingPayment}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shrink-0 transition-colors"
                >
                  Verify Now
                </button>
              </div>
            )}

            {/* Property Overview Strip */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="font-heading text-sm font-bold text-[#060C18] line-clamp-1">
                {property.title}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">{property.address || property.locality || "Pune West"}</p>
              <div className="mt-3 flex items-center justify-between text-xs pt-3 border-t border-slate-200/80">
                <div>
                  <span className="text-slate-400">Monthly Rent: </span>
                  <span className="font-bold text-slate-800">{formatCurrency(rent)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Security Deposit: </span>
                  <span className="font-bold text-slate-800">{formatCurrency(deposit)}</span>
                </div>
              </div>
            </div>

            {/* Authoritative Pricing Comparison & Wallet Breakdown */}
            <div className="rounded-2xl border border-[#C5A059]/40 bg-gradient-to-br from-[#F4EBD9]/40 to-white p-5 space-y-3.5">
              {standardBrokerage > 0 && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5DCC9] bg-[#F7F3EB] p-3 text-center">
                  <div className="border-r border-[#E5DCC9] pr-2">
                    <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500">
                      STANDARD BROKERAGE (1.5X)
                    </div>
                    <div className="mt-1 text-base font-semibold text-slate-500 line-through">
                      {formatCurrency(Math.round(standardBrokerage))}
                    </div>
                  </div>
                  <div className="pl-2">
                    <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700">
                      GUARANTEED SAVINGS
                    </div>
                    <div className="mt-1 text-base font-extrabold text-emerald-700">
                      {guaranteedSavings > 0
                        ? `+ ${formatCurrency(guaranteedSavings)} (${savingsPercent}%)`
                        : "Zero Commission"}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center pb-2 border-b border-[#C5A059]/20">
                <div>
                  <span className="font-heading text-sm font-bold text-[#060C18]">
                    KEYRA Service & Deal Closure Fee
                  </span>
                  <p className="text-[11px] text-[#006A61] font-medium">Mandatory Deal Closure Fee • Flat zero-brokerage pass</p>
                </div>
                <div className="text-right">
                  <span className="font-heading text-lg font-bold text-slate-800">
                    ₹{checkoutData && checkoutData.originalFee != null ? checkoutData.originalFee.toLocaleString("en-IN") : "9,999"}
                  </span>
                </div>
              </div>

              {/* Authoritative Server-Side Wallet Discount Breakdown */}
              {checkoutData && ((checkoutData.walletDiscount ?? 0) > 0 || (checkoutData.remainingWalletBalance ?? 0) > 0) && (
                <div className="flex justify-between items-center bg-white/80 p-3 rounded-xl border border-[#C5A059]/30">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-[#C5A059]/10 text-[#C5A059]">
                      <Wallet className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-800">KEYRA Wallet Cash</span>
                      <p className="text-[10px] text-slate-500">
                        {(checkoutData.walletDiscount ?? 0) > 0
                          ? `₹${(checkoutData.walletDiscount ?? 0).toLocaleString("en-IN")} applied to this deal`
                          : `Available balance: ₹${(checkoutData.remainingWalletBalance ?? 0).toLocaleString("en-IN")}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    {(checkoutData.walletDiscount ?? 0) > 0 && (
                      <span className="font-heading text-sm font-extrabold text-emerald-600">
                        - ₹{(checkoutData.walletDiscount ?? 0).toLocaleString("en-IN")}
                      </span>
                    )}
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useWallet}
                        onChange={(e) => handleToggleWallet(e.target.checked)}
                        disabled={isInitiating || isProcessingPayment}
                        aria-label="Use KEYRA Wallet Cash"
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#006A61]"></div>
                    </label>
                  </div>
                </div>
              )}

              {/* Promo Code Input */}
              <div className="rounded-xl border border-slate-200 bg-white/80 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Have a Promo Code?</span>
                  {(checkoutData?.promoDiscount ?? 0) > 0 && checkoutData?.promoCode && (
                    <span className="text-xs font-extrabold text-emerald-700">
                      - ₹{checkoutData.promoDiscount?.toLocaleString("en-IN")} ({checkoutData.promoCode})
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    disabled={!!appliedPromoCode || isInitiating}
                    placeholder="Enter code (e.g. KEYRA500)"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#060C18]/20"
                  />
                  {!appliedPromoCode ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isInitiating || !promoInput.trim()}
                      onClick={() => fetchCheckoutCalculation(useWallet, promoInput.trim().toUpperCase())}
                    >
                      Apply
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isInitiating}
                      onClick={() => {
                        setPromoInput("");
                        setAppliedPromoCode(null);
                        setPromoFeedback(null);
                        fetchCheckoutCalculation(useWallet, "");
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                {promoFeedback && (
                  <p className={`text-[11px] font-semibold ${promoFeedback.isError ? "text-rose-600" : "text-emerald-700"}`}>
                    {promoFeedback.text}
                  </p>
                )}
              </div>

              {/* Final Amount Payable */}
              <div className="flex justify-between items-center pt-1">
                <div>
                  <span className="font-heading text-base font-extrabold text-[#060C18]">
                    Total Payable Now
                  </span>
                  {checkoutData?.isWalletOnly ? (
                    <p className="text-[11px] text-[#006A61] font-semibold">100% Settled via KEYRA Wallet</p>
                  ) : checkoutData && (checkoutData.walletDiscount ?? 0) > 0 && checkoutData.gatewayPayable === 1 ? (
                    <p className="text-[11px] text-amber-700 font-medium">₹1.00 gateway token payment required</p>
                  ) : (
                    <p className="text-[11px] text-slate-500">Secure checkout via Razorpay</p>
                  )}
                </div>
                <div className="text-right">
                  <span className="font-heading text-2xl font-extrabold text-[#006A61]">
                    ₹{checkoutData && checkoutData.gatewayPayable != null ? checkoutData.gatewayPayable.toLocaleString("en-IN") : "9,999"}
                  </span>
                </div>
              </div>

              {guaranteedSavings > 0 && (
                <div className="pt-2 border-t border-[#C5A059]/20 text-[11px] font-bold text-emerald-700">
                  ✨ You save {formatCurrency(guaranteedSavings)} ({savingsPercent}%) compared to standard 1.5x brokerage fees
                </div>
              )}
            </div>

            {/* Deliverables Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h5 className="font-heading text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  DELIVERABLE CHECKLIST
                </h5>
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9A7630]">
                  4 INCLUDED SERVICES
                </span>
              </div>
              <div className="space-y-2 text-xs text-slate-700">
                <div className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F1E36] text-[#C5A059]">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div>
                    <strong className="text-slate-900 block">Dedicated Closure & Move-In Coordinator</strong>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      A dedicated KEYRA executive manages property reservation, owner coordination, and smooth move-in scheduling from confirmation to possession.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F1E36] text-[#C5A059]">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <strong className="text-slate-900 block">Direct Key Handover & Move-In Audit</strong>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      On-site physical key handover paired with a room-by-room move-in condition audit and timestamped photo checklist to protect your deposit.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F1E36] text-[#C5A059]">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <strong className="text-slate-900 block">Single-Point Maintenance Support</strong>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      Dedicated post move-in support for plumbing, electrical, and upkeep tickets—report directly on KEYRA and we dispatch executives quickly.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F1E36] text-[#C5A059]">
                    <BadgeCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <strong className="text-slate-900 block">100% Document-Verified Owners</strong>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      Identity and ownership document verification on every listed property for a transparent, trusted, and brokerage-free move-in.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Legal Agreement & E-Stamp Notice */}
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 text-[11px] text-amber-950 leading-relaxed space-y-1">
              <p className="flex items-center gap-1.5 font-extrabold text-amber-900 text-xs">
                <Scale className="h-4 w-4 text-amber-700" /> Legal Agreement & E-Stamp Notice
              </p>
              <p>
                Note: KEYRA offers guidance on standard lease procedures, but does NOT directly draft, generate, or issue legal rental agreements or e-stamp papers. Rental agreement execution remains the responsibility of the tenant and owner.
              </p>
            </div>

            {/* Single-Point Issue Resolution Banner */}
            <div className="rounded-2xl bg-[#0F1E36] p-4 text-white space-y-2.5">
              <div className="flex items-center gap-2 font-heading text-xs font-extrabold">
                <Headphones className="h-4 w-4 text-[#C5A059]" />
                <span>Single-Point Issue Resolution Included</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Once your fee is paid, you can log maintenance tickets (plumbing, electrical, structural) anytime directly to KEYRA. We dispatch executives to resolve issues on-ground.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  "Plumbing & Electrical Dispatch",
                  "Move-In Key Handover",
                  "Zero Brokerage Guaranteed",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Action CTA / Approval Workflow */}
            {pendingVerificationPayload ? (
              <Button
                variant="gold"
                onClick={handleRetryVerification}
                disabled={isProcessingPayment}
                className="w-full justify-center h-12 text-sm font-bold shadow-gold bg-amber-600 hover:bg-amber-700 text-white"
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying Payment...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" /> Retry Payment Verification
                  </>
                )}
              </Button>
            ) : finalizationData?.propertyAlreadyRented ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
                This property is already rented out or unavailable for finalization.
              </div>
            ) : finalizationData?.status === "APPROVAL_PENDING" ||
              finalizationData?.dealStatus === "APPROVAL_PENDING" ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                <div>
                  <p className="text-xs font-extrabold text-amber-900">
                    Availability Verification Pending
                  </p>
                  <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                    We received your request. KEYRA admin is confirming with the owner that this flat has not been rented offline. Payment of ₹9,999 will unlock for 24 hours once approved.
                  </p>
                </div>
                {statusFeedback && (
                  <p className="text-[11px] font-semibold text-amber-900 bg-amber-100/80 rounded-lg px-2.5 py-1.5">
                    {statusFeedback}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => refreshApprovalStatus(false)}
                  disabled={isRefreshingStatus}
                  className="w-full justify-center h-9 text-xs font-bold border-amber-400 text-amber-900 hover:bg-amber-100"
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isRefreshingStatus ? "animate-spin" : ""}`} />
                  {isRefreshingStatus ? "Checking..." : "Refresh Status"}
                </Button>
              </div>
            ) : finalizationData?.requiresApproval && !finalizationData?.canPayNow ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                {(finalizationData?.status === "APPROVAL_REJECTED" ||
                  finalizationData?.dealStatus === "APPROVAL_REJECTED") && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800">
                    <strong className="block">Previous Request Declined</strong>
                    <span>{finalizationData.rejectionReason || "Property was marked unavailable."}</span>
                  </div>
                )}
                {(finalizationData?.status === "APPROVAL_EXPIRED" ||
                  finalizationData?.dealStatus === "APPROVAL_EXPIRED") && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-[11px] text-orange-800">
                    Your 24-hour payment approval window expired. Submit a fresh request below.
                  </div>
                )}
                <div>
                  <p className="text-xs font-extrabold text-[#0F1E36]">
                    Step 1: Request Availability Check (₹0 Now)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Submit a free request first. KEYRA admin confirms with the owner before unlocking the ₹9,999 closure payment.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Preferred Move-In (Optional)
                    </label>
                    <input
                      type="date"
                      value={preferredMoveInDate}
                      onChange={(e) => setPreferredMoveInDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      placeholder="Visited today, ready to close"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="gold"
                  onClick={handleRequestApproval}
                  disabled={isSubmittingRequest}
                  className="w-full justify-center h-11 text-sm font-bold shadow-gold"
                >
                  {isSubmittingRequest ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting Request...
                    </>
                  ) : (
                    <>
                      Request Property Finalization <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <>
                {finalizationData?.requiresApproval && finalizationData?.approvalExpiresAt && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <strong>Admin Verified Available!</strong> Pay before{" "}
                    {new Date(finalizationData.approvalExpiresAt).toLocaleString("en-IN")} to lock this property.
                  </div>
                )}
                {checkoutData?.isWalletOnly ? (
                  <Button
                    variant="gold"
                    onClick={handleProceedToPayment}
                    disabled={isProcessingPayment || isInitiating}
                    className="w-full justify-center h-12 text-sm font-bold shadow-gold"
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Confirming Wallet Settlement...
                      </>
                    ) : (
                      <>
                        Finalize with Wallet Cash (₹0 Payable) <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    variant="gold"
                    onClick={handleProceedToPayment}
                    disabled={isProcessingPayment || isInitiating || !checkoutData}
                    className="w-full justify-center h-12 text-sm font-bold shadow-gold"
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Payment...
                      </>
                    ) : (
                      <>
                        Proceed to Pay ₹{checkoutData && checkoutData.gatewayPayable != null ? checkoutData.gatewayPayable.toLocaleString("en-IN") : "9,999"} <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                )}
              </>
            )}

            <p className="text-[10px] text-center text-slate-400">
              Secured by Razorpay. 100% Satisfaction & Deal Closure Commitment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
