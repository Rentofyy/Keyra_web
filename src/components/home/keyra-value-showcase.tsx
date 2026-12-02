"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeIndianRupee,
  ClipboardCheck,
  Coffee,
  Gift,
  Globe,
  Handshake,
  IndianRupee,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  Percent,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { KeyraLogo } from "@/components/common/keyra-logo";

export interface ValueHighlightItem {
  id: string;
  badge: string;
  title: string;
  summary: string;
  detail: string;
  icon: LucideIcon;
  tone: "gold" | "teal" | "navy";
}

/**
 * Tier 1: Direct Financial & Welcome Rewards when listing with KEYRA.
 * Structured around the 5 owner & rental benefits using KEYRA's design system.
 */
export const KEYRA_OWNER_REWARDS: ValueHighlightItem[] = [
  {
    id: "direct-rent",
    badge: "Monthly Income",
    title: "Earn Direct Monthly Rent",
    summary: "100% of your monthly rent, zero broker deductions.",
    detail:
      "Collect your agreed monthly rent directly from verified working-professional tenants on schedule—with no recurring cuts or middleman delays.",
    icon: IndianRupee,
    tone: "navy",
  },
  {
    id: "deposit-protection",
    badge: "100% Protected",
    title: "Secure Security Deposit",
    summary: "Full agreed deposit paid directly with audit proof.",
    detail:
      "Your rental deposit stays completely protected directly between you and your tenant, backed by timestamped room-by-room condition documentation.",
    icon: BadgeIndianRupee,
    tone: "teal",
  },
  {
    id: "instant-wallet-cash",
    badge: "Instant Credit",
    title: "₹500 Instant Wallet Cash",
    summary: "Credited immediately when you publish your property.",
    detail:
      "Receive ₹500 in your KEYRA Wallet the moment your listing goes live—redeemable toward Care Complete upgrades and concierge services.",
    icon: Wallet,
    tone: "gold",
  },
  {
    id: "rented-cashback",
    badge: "Success Reward",
    title: "₹500 Cashback Once Rented",
    summary: "Guaranteed ₹500 cash bonus upon lease closure.",
    detail:
      "Once your home is rented out via KEYRA and marked as leased, claim an extra ₹500 direct reward—putting cash back in your pocket instead of paying brokerage.",
    icon: Sparkles,
    tone: "gold",
  },
  {
    id: "cafe-treat",
    badge: "Signature Welcome",
    title: "KEYRA Café Treat on Closure",
    summary: "A complimentary café treat to celebrate handover.",
    detail:
      "Celebrate a smooth, zero-stress closure with a curated KEYRA Café Treat—our signature gesture for every seamless move-in milestone.",
    icon: Coffee,
    tone: "teal",
  },
];

/**
 * Tier 2: Managed Peace-of-Mind Guarantees handled end-to-end by KEYRA.
 */
export const KEYRA_MANAGED_GUARANTEES: ValueHighlightItem[] = [
  {
    id: "zero-brokerage",
    badge: "0% Commission",
    title: "Zero Brokerage, Always",
    summary: "Save 1 to 1.5 months rent from day one.",
    detail:
      "Neither homeowners nor tenants ever pay arbitrary percentage brokerage fees. Transparent platform services replace outdated broker commissions.",
    icon: Percent,
    tone: "teal",
  },
  {
    id: "move-in-out-inspection",
    badge: "Photo Audited",
    title: "Move-In & Move-Out Inspection",
    summary: "Physical condition reports at every handover.",
    detail:
      "Dedicated KEYRA field executives document fittings, walls, appliances, and meter readings on arrival and exit to safeguard your home and deposit.",
    icon: ClipboardCheck,
    tone: "navy",
  },
  {
    id: "no-disputes",
    badge: "Neutral Liaison",
    title: "No Owner–Tenant Disputes",
    summary: "KEYRA coordinates expectations and tickets cleanly.",
    detail:
      "From rent alignment and handover checklists to post-move maintenance support, our operations desk coordinates issues fairly without friction.",
    icon: Handshake,
    tone: "gold",
  },
  {
    id: "no-calls-hassle",
    badge: "Privacy First",
    title: "No Spam Calls, Zero Hassle",
    summary: "Pre-screened corporate visits handled for you.",
    detail:
      "Your personal phone number stays shielded from cold callers. KEYRA screens prospective tenants, schedules slots, and escorts physical tours.",
    icon: PhoneOff,
    tone: "navy",
  },
];

export interface PopupBenefitRow {
  id: string;
  title: string;
  description: string;
  badge: string;
  icon: LucideIcon;
  iconStyle: string;
  badgeStyle: string;
}

/**
 * Consolidated 5 Owner Benefits shown inside the opening KEYRA Welcome Popup.
 */
export const KEYRA_POPUP_BENEFITS: PopupBenefitRow[] = [
  {
    id: "popup-rent",
    title: "Earn Direct Monthly Rent",
    description: "100% of your rent, zero broker deductions.",
    badge: "Monthly Income",
    icon: IndianRupee,
    iconStyle: "bg-[#060C18] text-[#C5A059]",
    badgeStyle: "bg-slate-100 text-slate-700 border border-slate-200",
  },
  {
    id: "popup-deposit",
    title: "Secure Security Deposit",
    description: "Full agreed deposit paid directly with audit proof.",
    badge: "100% Protected",
    icon: ShieldCheck,
    iconStyle: "bg-[#E6F5F3] text-[#006A61]",
    badgeStyle: "bg-[#E6F5F3] text-[#006A61] border border-[#006A61]/20",
  },
  {
    id: "popup-inspection",
    title: "Move-in & Move-out Inspection",
    description: "Property condition check, damage report and fair settlement.",
    badge: "Verified Inspections",
    icon: ClipboardCheck,
    iconStyle: "bg-[#F4EBD9] text-[#8C6A24]",
    badgeStyle: "bg-[#F4EBD9]/80 text-[#8C6A24] border border-[#C5A059]/30",
  },
  {
    id: "popup-hassle-free",
    title: "No Owner–Tenant Hassle",
    description:
      "We handle screening, communication, issues and coordination for you.",
    badge: "Hassle-Free",
    icon: Handshake,
    iconStyle: "bg-sky-50 text-sky-700",
    badgeStyle: "bg-sky-50 text-sky-700 border border-sky-200",
  },
  {
    id: "popup-rewards",
    title: "Keyra Rewards & Treats",
    description:
      "Get ₹500 Wallet Cash + ₹500 Cash on successful rent-out, plus special Keyra Treats for multiple properties!",
    badge: "Extra Rewards",
    icon: Gift,
    iconStyle: "bg-purple-50 text-purple-700",
    badgeStyle: "bg-purple-50 text-purple-700 border border-purple-200",
  },
];

const WELCOME_SESSION_KEY = "keyra_welcome_showcase_seen";

function toneStyles(tone: ValueHighlightItem["tone"]) {
  if (tone === "gold") {
    return {
      iconBg: "bg-[#F4EBD9] text-[#8C6A24] border border-[#C5A059]/30",
      badge: "bg-[#F4EBD9]/80 text-[#8C6A24] border border-[#C5A059]/30",
    };
  }
  if (tone === "teal") {
    return {
      iconBg: "bg-[#E6F5F3] text-[#006A61] border border-[#006A61]/20",
      badge: "bg-[#E6F5F3] text-[#006A61] border border-[#006A61]/20",
    };
  }
  return {
    iconBg: "bg-[#060C18] text-[#C5A059] border border-[#060C18]",
    badge: "bg-slate-100 text-slate-700 border border-slate-200",
  };
}

/**
 * Opening welcome modal shown cleanly when entering keyra.in,
 * introducing KEYRA's owner rewards & managed guarantees with an Explore KEYRA CTA.
 */
export function KeyraWelcomeDialog({
  forceOpen = false,
  onDismiss,
}: {
  forceOpen?: boolean;
  onDismiss?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const alreadySeen =
      !forceOpen && window.sessionStorage.getItem(WELCOME_SESSION_KEY) === "1";
    if (!alreadySeen) {
      setIsVisible(true);
    }
  }, [forceOpen]);

  useEffect(() => {
    if (!isVisible) return;
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.showModal === "function" && !dialog.open) {
      dialog.showModal();
    }
  }, [isVisible]);

  const handleClose = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(WELCOME_SESSION_KEY, "1");
    }
    const dialog = dialogRef.current;
    if (dialog && dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
    setIsVisible(false);
    onDismiss?.();
  };

  // Fallback for browsers without <dialog closedby="any"> light dismiss (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isVisible) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        handleClose();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  });

  if (!isVisible && !forceOpen) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
      className="m-auto w-[min(94vw,35rem)] max-h-[92dvh] overflow-y-auto rounded-3xl border border-[#C5A059]/35 bg-gradient-to-b from-[#060C18] via-[#0A1528] to-[#060C18] p-0 text-white shadow-2xl"
    >
      <div className="relative px-5 pt-6 pb-6 sm:px-7 sm:pt-7 sm:pb-7">
        {/* Subtle Gold Grid Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#C5A059_1px,transparent_1px)] [background-size:22px_22px] opacity-10 pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close KEYRA welcome overview"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Brand Header */}
        <div className="relative flex flex-col items-center text-center">
          <KeyraLogo mode="dark" variant="tight" height={32} href={null} />

          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/45 bg-[#C5A059]/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[#C5A059]">
            <Sparkles className="h-3 w-3" /> Welcome to KEYRA
          </span>

          <h1
            id={titleId}
            className="mt-2.5 font-heading text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-snug max-w-md"
          >
            List Your Property on KEYRA &amp;{" "}
            <span className="text-[#C5A059]">Get More Than Just a Tenant</span>
          </h1>

          <p className="mt-1.5 text-[11.5px] sm:text-xs text-slate-300 max-w-md leading-relaxed">
            A modern, zero-brokerage rental platform for homeowners and verified tenants — combining instant rewards, audited inspections, and hassle-free coordination.
          </p>
        </div>

        {/* Clean White Benefits Card */}
        <div className="relative mt-5 rounded-2xl bg-white p-4 sm:p-5 text-slate-900 shadow-xl border border-slate-100">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="font-heading text-xs sm:text-sm font-black uppercase tracking-wide text-[#060C18]">
              KEYRA OWNER BENEFITS
            </h2>
            <span className="rounded-full border border-[#C5A059]/40 bg-[#F4EBD9] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#8C6A24]">
              5 Direct Perks
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {KEYRA_POPUP_BENEFITS.map((row) => {
              const Icon = row.icon;
              return (
                <article
                  key={row.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-3 last:pb-0.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${row.iconStyle}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-xs sm:text-[13px] font-extrabold text-[#060C18] leading-snug">
                        {row.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
                        {row.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`hidden sm:inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${row.badgeStyle}`}
                  >
                    {row.badge}
                  </span>
                </article>
              );
            })}
          </div>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="relative mt-4 flex flex-col items-center gap-2.5">
          <Link
            href="/owner/properties/new"
            onClick={handleClose}
            className="w-full"
          >
            <Button
              type="button"
              variant="gold"
              size="lg"
              className="w-full justify-center font-extrabold text-sm h-11 rounded-full shadow-gold flex items-center gap-2"
            >
              <span>List Your Property on KEYRA Now</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          <button
            type="button"
            autoFocus
            onClick={handleClose}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C5A059]/40 bg-white/5 px-5 py-2 text-xs font-bold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Globe className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>Explore www.keyra.in</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Elaborated Home Screen Showcase presenting KEYRA's full owner rewards
 * and managed rental guarantees in KEYRA's clean Navy / Gold / Slate theme.
 */
export function KeyraValueShowcase({
  onOpenOverview,
}: {
  onOpenOverview?: () => void;
}) {
  return (
    <section
      id="about-keyra"
      className="py-14 sm:py-20 bg-[#F8F9FF] border-b border-slate-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A059]/40 bg-[#F4EBD9]/70 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8C6A24]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#8C6A24]" />
              <span>Why Property Owners &amp; Tenants Choose KEYRA</span>
            </div>
            <h2 className="mt-3 font-heading text-2xl sm:text-4xl font-extrabold text-[#060C18] tracking-tight leading-tight">
              List Your Property on KEYRA &amp;{" "}
              <span className="text-[#9A7630]">
                Get More Than Just a Tenant
              </span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              We combine direct rent and protected deposits with instant cash rewards, physical move-in audits, and zero-brokerage coordination—so both owners and tenants rent with total clarity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/properties">
              <Button
                variant="gold"
                size="lg"
                className="font-extrabold text-sm shadow-gold px-6 flex items-center gap-2"
              >
                <span>Explore KEYRA Homes</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            {onOpenOverview && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={onOpenOverview}
                className="border-slate-300 bg-white text-[#060C18] hover:bg-slate-100 font-semibold text-sm"
              >
                Quick Summary Card
              </Button>
            )}
          </div>
        </div>

        {/* Tier 1: 5 Financial & Welcome Rewards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-xs font-extrabold uppercase tracking-widest text-slate-500">
              1. Direct Income &amp; Listing Rewards
            </h3>
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#006A61]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Zero Hidden Deductions
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {KEYRA_OWNER_REWARDS.map((item) => {
              const Icon = item.icon;
              const styles = toneStyles(item.tone);
              return (
                <article
                  key={item.id}
                  className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C5A059]/60 hover:shadow-elevated flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${styles.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${styles.badge}`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h4 className="font-heading text-base font-extrabold text-[#060C18]">
                      {item.title}
                    </h4>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Tier 2: 4 Managed Guarantees */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-heading text-lg font-extrabold text-[#060C18]">
                2. Zero-Hassle Managed Rental Protection
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Every verified listing includes hands-on KEYRA field operations from tour to move-out.
              </p>
            </div>
            <Link href="/owner/properties/new">
              <Button
                variant="outline"
                size="sm"
                className="border-[#C5A059] text-[#060C18] hover:bg-[#F4EBD9]/40 font-bold text-xs"
              >
                List Property in 3 Mins →
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {KEYRA_MANAGED_GUARANTEES.map((item) => {
              const Icon = item.icon;
              const styles = toneStyles(item.tone);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition-colors hover:bg-white hover:border-[#C5A059]/50"
                >
                  <div className="flex items-center gap-3 mb-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconBg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {item.badge}
                      </span>
                      <h4 className="font-heading text-sm font-extrabold text-[#060C18]">
                        {item.title}
                      </h4>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
