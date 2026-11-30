"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth-store";
import { PropertyDetail } from "@/types/property";
import { normalizeProperty, formatBhk, deriveLocality, getPropertyPhotos } from "@/lib/property-helper";
import { formatRent, formatCurrency, loadRazorpayScript, getActiveRazorpayKeyId } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  Lock,
} from "lucide-react";

export default function PropertyVisitPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = params?.id as string;

  const { isAuthenticated, openAuthModal, user } = useAuthStore();
  const [visitDate, setVisitDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });
  const [visitTimeSlot, setVisitTimeSlot] = useState("10:00 AM - 12:00 PM");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Fetch property
  const { data: rawProperty, isLoading } = useQuery<PropertyDetail>({
    queryKey: ["property-visit", propertyId],
    queryFn: async () => {
      const res = await apiClient.get<PropertyDetail>(`/properties/${propertyId}`);
      return res.data;
    },
    enabled: !!propertyId && isAuthenticated,
  });

  const property = rawProperty ? (normalizeProperty(rawProperty) as PropertyDetail) : null;

  // Prompt sign in if unauthenticated on direct visit
  useEffect(() => {
    if (!isAuthenticated && propertyId) {
      openAuthModal(`/properties/${propertyId}/visit`);
    }
  }, [isAuthenticated, propertyId, openAuthModal]);

  const handleBookVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }

    setIsSubmitting(true);
    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert("Unable to load Razorpay payment gateway. Please check your internet connection.");
        setIsSubmitting(false);
        return;
      }

      // Initiate official Razorpay order with backend
      let checkoutData: any = null;
      try {
        const checkoutRes = await apiClient.post<any>("/tenant/visits/checkout", {
          amount: 39.0,
          packageType: "SINGLE_VISIT",
          propertyId,
          useWalletCash: false,
        });
        checkoutData = checkoutRes.data;
      } catch (checkoutErr: any) {
        console.error("Visit checkout initiation error:", checkoutErr);
        const errMsg = checkoutErr.response?.data?.message || "Failed to initiate visit payment order.";
        alert(errMsg);
        setIsSubmitting(false);
        return;
      }

      if (!checkoutData?.orderId || !checkoutData.orderId.startsWith("order_")) {
        alert("Failed to initiate secure visit payment order with Razorpay. Please try again.");
        setIsSubmitting(false);
        return;
      }

      const razorpayKey = getActiveRazorpayKeyId(checkoutData?.keyId);

      const logoUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/images/keyra-logo.png`
          : undefined;

      const options: any = {
        key: razorpayKey,
        amount: checkoutData?.amountInPaise || checkoutData?.amountInSubunits || 3900, // ₹39 in paise
        currency: checkoutData?.currency || "INR",
        name: "KEYRA",
        description: `Guided Tour Visit Fee (₹39) - ${property?.societyName || property?.title || "Property"}`,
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
          setIsSubmitting(true);
          try {
            if (response.razorpay_signature && (response.razorpay_order_id || checkoutData?.orderId)) {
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
            setIsSuccess(true);
          } catch (err: any) {
            alert(
              err.response?.data?.message ||
                "Payment was successful, but visit submission failed. Please contact support."
            );
          } finally {
            setIsSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsSubmitting(false);
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", (response: any) => {
        alert(`Payment failed: ${response.error?.description || "Transaction declined"}`);
        setIsSubmitting(false);
      });
      rzp.open();
    } catch (err: any) {
      alert("Failed to initiate payment for visit. Please try again.");
      setIsSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-20 bg-slate-50/50">
        <div className="mx-auto max-w-md w-full rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#060C18] text-[#C5A059] shadow-sm">
            <Lock className="h-8 w-8 text-[#C5A059]" />
          </div>
          <h2 className="font-heading text-2xl font-extrabold text-[#060C18] mt-5">
            Sign In to Schedule Visit
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
            Please sign in with your mobile number to book a guided property walkthrough with our dedicated KEYRA field executive.
          </p>
          <Button
            variant="gold"
            onClick={() => openAuthModal(`/properties/${propertyId}/visit`)}
            className="w-full mt-6 h-12 font-bold shadow-gold text-sm"
          >
            Sign In with Mobile
          </Button>
          <div className="mt-4">
            <Link
              href="/properties"
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
            >
              ← Back to Browse Properties
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#C5A059]" />
        <p className="mt-3 text-sm text-slate-500">Loading visit details...</p>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-base font-bold text-slate-800">Property listing not found</p>
        <Link href="/properties">
          <Button variant="outline" className="mt-4">
            Browse Properties
          </Button>
        </Link>
      </div>
    );
  }

  const photos = getPropertyPhotos(property);
  const bhk = formatBhk(property.bhkType || property.bhk);
  const locality = deriveLocality(property.address, property.locality);

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10">
      <Link
        href={`/properties/${propertyId}`}
        className="inline-flex items-center text-xs font-semibold text-slate-500 hover:text-slate-800 mb-6"
      >
        <ChevronLeft className="h-4 w-4 mr-1" /> Back to Property Details
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card">
        {isSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-heading text-2xl font-extrabold text-[#060C18]">
              Visit Requested
            </h2>
            <p className="text-xs text-slate-600 max-w-sm mx-auto">
              Your visit request for &quot;<strong className="text-slate-900">{property.societyName || property.title}</strong>&quot; has been submitted.
            </p>

            {/* Visit summary card matching mobile app */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs space-y-2 max-w-md mx-auto">
              <div className="flex items-center gap-2 text-slate-700">
                <Calendar className="h-4 w-4 text-[#C5A059]" />
                <span className="font-semibold">{visitDate}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Clock className="h-4 w-4 text-[#C5A059]" />
                <span className="font-semibold">{visitTimeSlot}</span>
              </div>
              <div className="pt-1">
                <span className="inline-block rounded-md bg-amber-100 border border-amber-200/80 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Status: REQUESTED (Awaiting Staff Assignment)
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              We will assign you staff as soon as possible. You can track this request in your visit schedule.
            </p>

            <div className="pt-3 flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
              <Link href="/tenant/visits" className="w-full sm:w-auto flex-1">
                <Button variant="gold" className="w-full font-bold shadow-gold">
                  View All Visits
                </Button>
              </Link>
              <Link href={`/properties/${propertyId}`} className="w-full sm:w-auto flex-1">
                <Button variant="outline" className="w-full">
                  Back to Property
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleBookVisit} className="space-y-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#006A61] bg-[#E6F5F3] px-2.5 py-1 rounded-full">
                Zero Brokerage Visit
              </span>
              <h1 className="font-heading text-2xl font-extrabold text-[#060C18] mt-2">
                Schedule Physical Property Visit
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Inspect before signing. Accompanied by a dedicated KEYRA field executive.
              </p>
            </div>

            {/* Property Snippet Card */}
            <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="relative h-16 w-20 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                <img
                  src={photos[0]}
                  alt={property.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-heading text-sm font-bold text-slate-900 truncate">
                  {property.societyName ? `${bhk} in ${property.societyName}` : property.title}
                </p>
                <p className="text-xs text-slate-500 flex items-center mt-0.5">
                  <MapPin className="h-3 w-3 text-[#C5A059] mr-1 shrink-0" />
                  {locality}, Pune West
                </p>
                <p className="font-heading text-xs font-bold text-[#060C18] mt-1">
                  {formatRent(property.monthlyRent || property.rentAmount || 0)}/mo
                </p>
              </div>
            </div>

            {/* Date Selection */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Preferred Date
              </label>
              <input
                type="date"
                required
                min={new Date().toISOString().split("T")[0]}
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#C5A059] focus:outline-none"
              />
            </div>

            {/* Time Slot Selection */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Preferred Time Slot
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {[
                  "10:00 AM - 12:00 PM",
                  "12:00 PM - 02:00 PM",
                  "02:00 PM - 04:00 PM",
                  "04:00 PM - 06:00 PM",
                ].map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setVisitTimeSlot(slot)}
                    className={`rounded-xl border p-3 text-xs font-bold transition-all text-center ${
                      visitTimeSlot === slot
                        ? "border-[#060C18] bg-[#060C18] text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 inline mr-1 opacity-70" />
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Nominal Visit Fee & Guided Tour Explanation */}
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-xs space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#060C18] text-[#C5A059]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">Nominal Visit Fee: ₹39</p>
                    <p className="text-[11px] text-amber-800 font-medium">Zero Brokerage • In-Person Guided Home Tour</p>
                  </div>
                </div>
                <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-extrabold">
                  ₹39 / visit
                </span>
              </div>
              <div className="space-y-1.5 text-slate-600 text-[11.5px] leading-relaxed">
                <p className="font-bold text-slate-800">Why a ₹39 visit fee?</p>
                <p>
                  This nominal fee directly covers your <strong>dedicated KEYRA Field Executive</strong> who personally meets you at the property and gives you a complete, unhurried home tour.
                </p>
                <p className="text-slate-500 text-[11px]">
                  It also filters out casual enquiries so the property owner reserves exclusive time for your scheduled walkthrough.
                </p>
              </div>
            </div>

            <Button
              type="submit"
              variant="gold"
              disabled={isSubmitting}
              className="w-full justify-center h-12 text-sm font-bold shadow-gold"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting Request...
                </>
              ) : (
                "Submit Visit Request (₹39)"
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
