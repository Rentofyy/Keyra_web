"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { X, ArrowRight } from "lucide-react";

interface PublicBusinessAd {
  id: string;
  title: string;
  description?: string | null;
  imageUrl: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  targetUrl?: string | null;
  placement?: string | null;
  fitMode?: string | null;
  showOverlay?: boolean;
}

const POPUP_AD_SESSION_KEY = "keyra_promo_popup_ad_seen";

function resolveWebAdMediaUrl(raw?: string | null): string {
  const url = (raw || "").trim();
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  const apiHost =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, "") ||
    "https://keyra-backend-803170070973.asia-south1.run.app";
  return url.startsWith("/") ? `${apiHost}${url}` : `${apiHost}/${url}`;
}

export function HomePromoPopup({ readyToShow }: { readyToShow: boolean }) {
  const [ad, setAd] = useState<PublicBusinessAd | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!readyToShow) return;
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(POPUP_AD_SESSION_KEY) === "1") return;

    let cancelled = false;
    apiClient
      .get<PublicBusinessAd[]>("/ads/active?placement=POPUP")
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const popupAd =
          list.find((item) => (item.placement || "").toUpperCase() === "POPUP") ||
          list[0];
        if (popupAd && resolveWebAdMediaUrl(popupAd.mediaUrl || popupAd.imageUrl)) {
          setAd(popupAd);
          setIsOpen(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [readyToShow]);

  const handleDismiss = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(POPUP_AD_SESSION_KEY, "1");
    }
    setIsOpen(false);
  };

  if (!isOpen || !ad) return null;

  const mediaUrl = resolveWebAdMediaUrl(ad.mediaUrl || ad.imageUrl);
  const fitMode = (ad.fitMode || "CONTAIN").toUpperCase();
  const objectClass =
    fitMode === "COVER"
      ? "object-cover"
      : fitMode === "FILL"
      ? "object-fill"
      : "object-contain";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-[380px] aspect-[3/4] rounded-2xl border border-[#E5A93C]/50 bg-[#1F070C] shadow-2xl overflow-visible">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close promotional popup"
          className="absolute -top-3.5 -right-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-white border border-white/40 shadow-lg hover:bg-slate-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative h-full w-full overflow-hidden rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl}
            alt={ad.title || "Featured Partner Promotion"}
            className={`h-full w-full ${objectClass} bg-[#1F070C]`}
          />

          {(ad.targetUrl || ad.description) && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4">
              <a
                href={ad.targetUrl || "#"}
                target={ad.targetUrl ? "_blank" : undefined}
                rel={ad.targetUrl ? "noopener noreferrer" : undefined}
                onClick={() => {
                  if (!ad.targetUrl) handleDismiss();
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E5A93C] to-[#F3C065] px-4 py-2.5 text-xs font-extrabold text-[#0C1424] shadow-md hover:opacity-95"
              >
                <span>Explore Offer</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
