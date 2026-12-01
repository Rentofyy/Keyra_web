"use client";

import { CheckCircle2, Circle, Headphones, Timer, BadgeCheck } from "lucide-react";

export type VisitPassPlan = "SINGLE_VISIT" | "VISIT_REFILL";

interface VisitPassSelectorProps {
  selectedPlan: VisitPassPlan;
  onSelectPlan: (plan: VisitPassPlan) => void;
}

/**
 * Shared Visit Pass Selector matching KEYRA Guided Visit Pass (mobile app parity).
 * Supports ₹39 Single Visit Pass (30 Days Validity) and ₹99 3-Visit Pack (30 Days Validity).
 */
export function VisitPassSelector({
  selectedPlan,
  onSelectPlan,
}: VisitPassSelectorProps) {
  const isSingle = selectedPlan === "SINGLE_VISIT";
  const isRefill = selectedPlan === "VISIT_REFILL";

  return (
    <div className="space-y-3">
      {/* Header badge */}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/40 bg-[#F4EBD9]/60 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#8C6A24]">
          KEYRA GUIDED VISITS
        </span>
        <span className="text-[11px] font-semibold text-slate-500">
          30 Days Validity
        </span>
      </div>

      {/* Package Selection: ₹39 Single Visit vs ₹99 3-Visit Pack */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Option 1: ₹39 Single Visit */}
        <button
          type="button"
          onClick={() => onSelectPlan("SINGLE_VISIT")}
          className={`text-left rounded-2xl p-3.5 transition-all border ${
            isSingle
              ? "border-2 border-emerald-600 bg-emerald-50/70 shadow-sm"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-emerald-800">
              1 VISIT PASS
            </span>
            {isSingle ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <Circle className="h-4 w-4 text-slate-300 shrink-0" />
            )}
          </div>
          <div className="mt-2 font-heading text-2xl font-black text-[#060C18]">
            ₹39
          </div>
          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
            Single Visit Charge
          </div>
          <div className="text-[10.5px] font-bold text-emerald-700 mt-0.5">
            30 Days Validity
          </div>
        </button>

        {/* Option 2: ₹99 3-Visit Saver Pack */}
        <button
          type="button"
          onClick={() => onSelectPlan("VISIT_REFILL")}
          className={`text-left rounded-2xl p-3.5 transition-all border ${
            isRefill
              ? "border-2 border-[#C5A059] bg-[#FDFBF7] shadow-sm"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-amber-800">
              3 VISITS • 67% OFF
            </span>
            {isRefill ? (
              <CheckCircle2 className="h-4 w-4 text-[#C5A059] shrink-0" />
            ) : (
              <Circle className="h-4 w-4 text-slate-300 shrink-0" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-heading text-2xl font-black text-[#060C18]">
              ₹99
            </span>
            <span className="text-xs font-medium text-slate-400 line-through">
              ₹297
            </span>
          </div>
          <div className="text-[11px] font-bold text-[#9A7630] mt-0.5">
            ₹33 / visit
          </div>
          <div className="text-[10.5px] font-medium text-slate-500 mt-0.5">
            30 Days Validity
          </div>
        </button>
      </div>

      {/* Deliverables / Value List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4EBD9]/70 text-[#8C6A24]">
              <Headphones className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                Dedicated Visit Executive
              </p>
              <p className="text-[10.5px] text-slate-500 truncate">
                Private on-site escort &amp; owner liaison
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded bg-[#F4EBD9] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#8C6A24]">
            INCLUDED
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4EBD9]/70 text-[#8C6A24]">
              <Timer className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                30 Days Pass Validity
              </p>
              <p className="text-[10.5px] text-slate-500 truncate">
                Use your scheduled visits within 30 days
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded bg-[#F4EBD9] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#8C6A24]">
            30 DAYS
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                100% Retainer Cashback
              </p>
              <p className="text-[10.5px] text-slate-500 truncate">
                Retainer auto-credited on final property booking
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-800">
            REBATE
          </span>
        </div>
      </div>
    </div>
  );
}
