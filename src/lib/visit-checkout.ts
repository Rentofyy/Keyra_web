import { apiClient } from "@/lib/api-client";
import { getActiveRazorpayKeyId, loadRazorpayScript } from "@/lib/utils";
import type { VisitPassPlan } from "@/components/visit/visit-pass-selector";

export interface ScheduleVisitPaymentParams {
  propertyId: string;
  propertyLabel?: string;
  visitDate: string;
  visitTimeSlot: string;
  selectedPlan: VisitPassPlan;
  user?: {
    fullName?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
  } | null;
  onSubmittingChange: (submitting: boolean) => void;
  onSuccess: () => void;
}

/**
 * Initiates a Razorpay order for Single Visit (₹39) or 3-Visit Saver Pack (₹99, 30 Days Validity),
 * verifies the cryptographic payment signature, and submits the scheduled visit request.
 */
export async function initiateAndPayForVisit({
  propertyId,
  propertyLabel,
  visitDate,
  visitTimeSlot,
  selectedPlan,
  user,
  onSubmittingChange,
  onSuccess,
}: ScheduleVisitPaymentParams): Promise<void> {
  onSubmittingChange(true);

  const isThreeVisits = selectedPlan === "VISIT_REFILL";
  const amountInRupees = isThreeVisits ? 99.0 : 39.0;
  const fallbackPaise = isThreeVisits ? 9900 : 3900;

  try {
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      alert("Unable to load Razorpay payment gateway. Please check your internet connection.");
      onSubmittingChange(false);
      return;
    }

    let checkoutData: any = null;
    try {
      const checkoutRes = await apiClient.post<any>("/tenant/visits/checkout", {
        amount: amountInRupees,
        packageType: selectedPlan,
        propertyId,
        useWalletCash: false,
      });
      checkoutData = checkoutRes.data;
    } catch (checkoutErr: any) {
      console.error("Visit checkout initiation error:", checkoutErr);
      const errMsg =
        checkoutErr.response?.data?.message || "Failed to initiate visit payment order.";
      alert(errMsg);
      onSubmittingChange(false);
      return;
    }

    if (!checkoutData?.orderId || !checkoutData.orderId.startsWith("order_")) {
      alert("Failed to initiate secure visit payment order with Razorpay. Please try again.");
      onSubmittingChange(false);
      return;
    }

    const razorpayKey = getActiveRazorpayKeyId(checkoutData?.keyId);
    const logoUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/images/keyra-logo.png`
        : undefined;

    const planDesc = isThreeVisits
      ? `3-Visit Saver Pack (₹99 • 30 Days Validity)`
      : `Guided Tour Visit Pass (₹39 • 30 Days Validity)`;

    const options: any = {
      key: razorpayKey,
      amount:
        checkoutData?.amountInPaise ||
        checkoutData?.amountInSubunits ||
        fallbackPaise,
      currency: checkoutData?.currency || "INR",
      name: "KEYRA",
      description: `${planDesc} - ${propertyLabel || "Property"}`,
      image: logoUrl,
      order_id: checkoutData.orderId,
      prefill: {
        name: user?.fullName || "Valued Customer",
        contact: user?.phoneNumber || "",
        email: user?.email || "customer@keyra.in",
      },
      theme: {
        color: "#060C18",
      },
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      }) => {
        onSubmittingChange(true);
        try {
          if (
            response.razorpay_signature &&
            (response.razorpay_order_id || checkoutData?.orderId)
          ) {
            await apiClient.post("/tenant/visits/verify", {
              orderId: response.razorpay_order_id || checkoutData?.orderId,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
          }

          await apiClient.post("/tenant/visits", {
            propertyId,
            visitDate,
            timeSlot: visitTimeSlot,
            paymentId: response.razorpay_payment_id,
          });
          onSuccess();
        } catch (err: any) {
          alert(
            err.response?.data?.message ||
              "Payment was successful, but visit submission failed. Please contact support."
          );
        } finally {
          onSubmittingChange(false);
        }
      },
      modal: {
        ondismiss: () => {
          if (checkoutData?.orderId) {
            apiClient
              .post(`/tenant/visits/checkout/${checkoutData.orderId}/cancel`)
              .catch(() => {});
          }
          onSubmittingChange(false);
        },
      },
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.on("payment.failed", (response: any) => {
      alert(
        `Payment failed: ${response.error?.description || "Transaction declined"}`
      );
      onSubmittingChange(false);
    });
    rzp.open();
  } catch {
    alert("Failed to initiate payment for visit. Please try again.");
    onSubmittingChange(false);
  }
}
