import { apiClient } from "./api-client";

export interface PromoValidationResponse {
  valid: boolean;
  promoCodeId?: string | null;
  code: string;
  discountType?: string | null;
  discountValue?: number | null;
  discountAmount: number;
  finalPayable: number;
  message: string;
}

const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://keyra-backend-803170070973.asia-south1.run.app/api/v1";

/**
 * Fires non-blocking behavioral lead telemetry via fetch so it never interferes
 * with transactional apiClient queues or interrupts checkout UI.
 */
export async function trackPlanInterest(params: {
  planCode: string;
  propertyId?: string | null;
  audience?: "OWNER" | "TENANT";
  eventType?: "PLAN_VIEWED" | "CHECKOUT_STARTED" | "CHECKOUT_DROPPED";
}): Promise<void> {
  try {
    if (typeof window === "undefined" || typeof fetch !== "function") return;
    const token =
      sessionStorage.getItem("keyra_token") ||
      localStorage.getItem("keyra_token");
    const baseUrl = apiClient.defaults?.baseURL || DEFAULT_API_BASE_URL;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    await fetch(`${baseUrl}/leads/plan-interest`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({
        planCode: params.planCode,
        propertyId: params.propertyId || undefined,
        audience: params.audience || "OWNER",
        eventType: params.eventType || "PLAN_VIEWED",
        sourcePlatform: "WEB",
      }),
    });
  } catch {
    // Non-critical tracking: ignore if guest or offline
  }
}

export async function validatePromoCode(params: {
  code: string;
  scope: "OWNER_PLAN" | "TENANT_FINALIZATION" | "PG_PLAN";
  planCode?: string;
  orderAmount: number;
}): Promise<PromoValidationResponse> {
  const res = await apiClient.post<PromoValidationResponse>("/promos/validate", {
    code: params.code.trim().toUpperCase(),
    scope: params.scope,
    planCode: params.planCode,
    orderAmount: params.orderAmount,
  });
  return res.data;
}
