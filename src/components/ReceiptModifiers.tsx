"use client";

import React, { useId, useRef } from "react";
import { motion } from "framer-motion";
import { formatTaka, useSplitStore } from "@/store/useSplitStore";
import type { FeeSplitMode } from "@/types/split";

const TIP_TICKS = [0, 5, 10, 15, 20] as const;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function DigitReel({ digit }: { digit: number }) {
  const clamped = Math.max(0, Math.min(9, digit));
  return (
    <span
      aria-hidden="true"
      className="relative inline-block h-[1.45em] w-[0.62em] overflow-hidden align-middle [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]"
    >
      <motion.span
        initial={false}
        animate={{ y: `${-clamped * 10}%` }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="flex flex-col items-center will-change-transform"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="block h-[1.45em] leading-[1.45em] text-center"
          >
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

function RollingPercentDial({ value }: { value: number }) {
  const rounded = Math.max(0, Math.min(20, Math.round(value)));
  const tens = Math.floor(rounded / 10);
  const ones = rounded % 10;

  return (
    <span className="inline-flex items-center font-mono text-[0.9375rem] font-bold text-[#111113] tabular-nums">
      <span className="sr-only">{rounded}%</span>
      {tens > 0 ? <DigitReel digit={tens} /> : null}
      <DigitReel digit={ones} />
      <span aria-hidden="true" className="ml-0.5 text-[0.75rem] text-[#6E6E73]">
        %
      </span>
    </span>
  );
}

function TactileSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex items-center w-10 h-6 rounded-full border p-[2px] transition-colors shrink-0 cursor-pointer ${
        checked
          ? "bg-[#111113] border-[#111113]"
          : "bg-[#E4E2DA] border-[#CBC8BE]"
      }`}
    >
      <motion.span
        initial={false}
        animate={{ x: checked ? 16 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className={`block w-[18px] h-[18px] rounded-full shadow-sm ${
          checked ? "bg-[#F6F5F0]" : "bg-[#FAF9F5]"
        }`}
      />
    </button>
  );
}

export function ReceiptModifiers({
  onInteract,
}: {
  onInteract?: () => void;
}) {
  const {
    summary,
    setVatRate,
    setServiceChargeRate,
    setTipRate,
    setFeeSplitMode,
  } = useSplitStore();

  const {
    receipt,
    config,
    vatAmount,
    serviceChargeAmount,
    tipAmount,
  } = summary;

  const tipSliderId = useId();
  const modePillId = useId();
  const isPointerActiveRef = useRef<boolean>(false);
  const pushedInDragRef = useRef<boolean>(false);

  const vatTargetRate = receipt.vatRate > 0 ? receipt.vatRate : 15;
  const serviceTargetRate =
    receipt.serviceChargeRate > 0 ? receipt.serviceChargeRate : 10;

  const isVatOn = config.vatRate > 0;
  const isServiceOn = config.serviceChargeRate > 0;
  const tipPercent = Math.max(0, Math.min(20, Math.round(config.tipRate)));
  const tipFillPct = (tipPercent / 20) * 100;

  const handleTipInput = (nextTip: number, coalesce: boolean) => {
    onInteract?.();
    setTipRate(nextTip, { coalesce });
  };

  return (
    <section
      aria-label="Receipt modifiers: tax, service charge, tip, and split mode"
      className="pt-2.5 mt-2 border-t border-dashed border-[#E4E2DA] space-y-3"
    >
      {/* 1. Live Modifier Pills: VAT & Service Charge */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E2DA] bg-[#FAF9F5] px-2.5 py-2">
          <div className="min-w-0">
            <span className="block text-[0.75rem] font-semibold text-[#111113]">
              VAT ({vatTargetRate}%)
            </span>
            <span
              className={`block font-mono text-[0.6875rem] tabular-nums ${
                isVatOn ? "text-[#111113]" : "text-[#6E6E73]"
              }`}
            >
              {formatTaka(vatAmount)}
            </span>
          </div>
          <TactileSwitch
            checked={isVatOn}
            label={`Toggle VAT ${vatTargetRate}%`}
            onToggle={() => {
              onInteract?.();
              setVatRate(isVatOn ? 0 : vatTargetRate);
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E2DA] bg-[#FAF9F5] px-2.5 py-2">
          <div className="min-w-0">
            <span className="block text-[0.75rem] font-semibold text-[#111113]">
              Service Charge ({serviceTargetRate}%)
            </span>
            <span
              className={`block font-mono text-[0.6875rem] tabular-nums ${
                isServiceOn ? "text-[#111113]" : "text-[#6E6E73]"
              }`}
            >
              {formatTaka(serviceChargeAmount)}
            </span>
          </div>
          <TactileSwitch
            checked={isServiceOn}
            label={`Toggle Service Charge ${serviceTargetRate}%`}
            onToggle={() => {
              onInteract?.();
              setServiceChargeRate(isServiceOn ? 0 : serviceTargetRate);
            }}
          />
        </div>
      </div>

      {/* 2. Draggable Tip Scrubber Widget (0% to 20%) + Masked Vertical Rolling Counter */}
      <div className="rounded-xl border border-[#E4E2DA] bg-[#FAF9F5] px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <label
              htmlFor={tipSliderId}
              className="text-[0.75rem] font-semibold text-[#111113]"
            >
              Tip
            </label>
            <span className="font-mono text-[0.6875rem] text-[#6E6E73] tabular-nums">
              {formatTaka(tipAmount)}
            </span>
          </div>
          <RollingPercentDial value={tipPercent} />
        </div>

        {/* Custom Horizontal Pill Slider with Overlaid Native Range Input */}
        <div className="relative flex items-center h-9 sm:h-7">
          <input
            id={tipSliderId}
            type="range"
            min={0}
            max={20}
            step={1}
            value={tipPercent}
            aria-valuetext={`${tipPercent}% tip (${formatTaka(tipAmount)})`}
            style={{ touchAction: "none" }}
            onPointerDown={() => {
              isPointerActiveRef.current = true;
              pushedInDragRef.current = false;
            }}
            onPointerUp={() => {
              isPointerActiveRef.current = false;
              pushedInDragRef.current = false;
            }}
            onPointerCancel={() => {
              isPointerActiveRef.current = false;
              pushedInDragRef.current = false;
            }}
            onBlur={() => {
              isPointerActiveRef.current = false;
              pushedInDragRef.current = false;
            }}
            onChange={(e) => {
              const nextVal = Number(e.target.value);
              const shouldCoalesce =
                isPointerActiveRef.current && pushedInDragRef.current;
              if (isPointerActiveRef.current) {
                pushedInDragRef.current = true;
              }
              handleTipInput(nextVal, shouldCoalesce);
            }}
            className="peer absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing z-20"
          />

          {/* Track + Ticks */}
          <div
            aria-hidden="true"
            className="relative w-full h-3 rounded-full bg-[#E4E2DA] border border-[#D4D1C7] overflow-hidden peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#111113]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${tipFillPct}%` }}
              transition={{ type: "spring", stiffness: 480, damping: 32 }}
              className="h-full rounded-full bg-[#111113]"
            />
            {TIP_TICKS.map((tick) => {
              const tickPct = (tick / 20) * 100;
              const isCovered = tick <= tipPercent;
              return (
                <span
                  key={tick}
                  style={{ left: `${tickPct}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full ${
                    isCovered ? "bg-[#F6F5F0]/60" : "bg-[#6E6E73]/55"
                  }`}
                />
              );
            })}
          </div>

          {/* Springy Thumb Knob */}
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ left: `${tipFillPct}%` }}
            transition={{ type: "spring", stiffness: 520, damping: 30 }}
            className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full bg-[#111113] border-2 border-[#F6F5F0] shadow-[0_3px_10px_rgba(17,17,19,0.35)] peer-active:scale-[1.14] transition-transform"
          />
        </div>

        {/* Clickable Tick Mark Snap Labels (0%, 5%, 10%, 15%, 20%) */}
        <div className="flex items-center justify-between pt-0.5">
          {TIP_TICKS.map((tick) => {
            const active = tipPercent === tick;
            return (
              <button
                key={tick}
                type="button"
                onClick={() => handleTipInput(tick, false)}
                className={`min-h-8 min-w-8 sm:min-h-6 sm:min-w-6 px-1.5 py-0.5 rounded font-mono text-[0.625rem] tabular-nums transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111113] text-[#F6F5F0] font-bold"
                    : "text-[#6E6E73] hover:text-[#111113]"
                }`}
              >
                {tick}%
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Proportional vs. Equal Split Switch with layoutId Sliding Pill */}
      <div className="space-y-1.5">
        <div
          role="group"
          aria-label="Tax and tip distribution mode"
          className="relative grid grid-cols-2 rounded-full border border-[#E4E2DA] bg-[#FAF9F5] p-0.5"
        >
          {(["proportional", "equal"] as FeeSplitMode[]).map((mode) => {
            const isActive = config.feeSplitMode === mode;
            const label = mode === "proportional" ? "Proportional" : "Equal";
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  onInteract?.();
                  setFeeSplitMode(mode);
                }}
                className={`relative z-10 min-h-7 rounded-full px-3 py-1 text-[0.75rem] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "text-[#F6F5F0]"
                    : "text-[#6E6E73] hover:text-[#111113]"
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId={modePillId}
                    transition={{ type: "spring", stiffness: 460, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[#111113]"
                  />
                ) : null}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-center text-[0.6875rem] text-[#6E6E73] leading-snug">
          {config.feeSplitMode === "proportional"
            ? "Fair: tax scales with what each person ordered"
            : "Divided equally across all seated friends"}
        </p>
      </div>
    </section>
  );
}
