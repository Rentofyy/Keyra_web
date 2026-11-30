import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount?: number | null): string {
  const val = typeof amount === "number" && !isNaN(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatRent(amount?: number | null): string {
  const val = typeof amount === "number" && !isNaN(amount) ? amount : 0;
  if (val >= 100000) {
    return `₹${(val / 100000).toFixed(1)}L`;
  }
  if (val >= 1000) {
    return `₹${(val / 1000).toFixed(0)}k`;
  }
  return `₹${val}`;
}

export function formatSqft(area?: number): string {
  if (!area) return "N/A";
  return `${area.toLocaleString("en-IN")} sq.ft.`;
}

export function formatDate(dateString?: string): string {
  if (!dateString) return "";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return dateString;
  }
}

/**
 * Authoritative Live Razorpay Merchant Key ID.
 * Matches Cloud Run backend credentials and Razorpay production KYC account.
 */
export const RAZORPAY_LIVE_KEY_ID = "rzp_live_U655L4EI5K7k6t";

/**
 * Resolves the valid active Razorpay key ID.
 * Filters out legacy test keys, placeholder values, and revoked merchant keys (e.g. rzp_live_Tz90q04o9KGn3l).
 */
export function getActiveRazorpayKeyId(serverKeyId?: string | null): string {
  const invalidKeys = [
    "rzp_test_TuuEAa58npPSlK",
    "rzp_live_Tz90q04o9KGn3l",
    "placeholder",
    "your_key",
  ];

  if (serverKeyId && !invalidKeys.some((inv) => serverKeyId.includes(inv))) {
    return serverKeyId;
  }

  const envKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  if (
    envKey &&
    !invalidKeys.some((inv) => envKey.includes(inv)) &&
    !envKey.startsWith("rzp_test")
  ) {
    return envKey;
  }

  return RAZORPAY_LIVE_KEY_ID;
}

/**
 * Dynamically loads the official Razorpay Checkout v1 script if not already present.
 */
export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
