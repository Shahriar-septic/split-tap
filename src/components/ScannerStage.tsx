"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Camera, Pause, Play, ReceiptText, Sparkles } from "lucide-react";
import { useSplitStore } from "@/store/useSplitStore";

interface PresetPillOption {
  receiptId: string;
  label: string;
}

const PRESET_PILLS: PresetPillOption[] = [
  { receiptId: "friday-dinner", label: "Friday Dinner · 7 items" },
  { receiptId: "cafe-study-run", label: "Café Run · 5 items" },
  { receiptId: "late-night-pizza", label: "Pizza Night · 4 items" },
];

interface OcrBox {
  id: string;
  tag: string;
  top: string;
  left: string;
  width: string;
  height: string;
  delay: number;
}

const OCR_DETECTION_BOXES: OcrBox[] = [
  {
    id: "ocr-header",
    tag: "MERCHANT · DATE",
    top: "12%",
    left: "12%",
    width: "76%",
    height: "13%",
    delay: 0.06,
  },
  {
    id: "ocr-items",
    tag: "LINE ITEMS",
    top: "29%",
    left: "12%",
    width: "76%",
    height: "39%",
    delay: 0.16,
  },
  {
    id: "ocr-totals",
    tag: "VAT · SERVICE · TOTAL",
    top: "72%",
    left: "12%",
    width: "76%",
    height: "15%",
    delay: 0.27,
  },
];

const EXTRACTION_DURATION_MS = 650;

export function ScannerStage() {
  const { state, selectReceipt, setStage } = useSplitStore();
  const prefersReducedMotion = useReducedMotion();

  const frameRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const [frameHeight, setFrameHeight] = useState<number>(340);
  const [scanPaused, setScanPaused] = useState<boolean>(false);
  const [extractingReceiptId, setExtractingReceiptId] = useState<string | null>(
    null
  );

  const isExtracting = extractingReceiptId !== null;

  // Track framing box height so the 2px scan beam animates purely via GPU transform `y`
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;

    const updateSize = () => {
      const h = el.clientHeight;
      if (h > 0) setFrameHeight(h);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerCapture = (receiptId: string) => {
    if (isExtracting) return;
    setExtractingReceiptId(receiptId);

    timerRef.current = window.setTimeout(() => {
      selectReceipt(receiptId);
      setStage(2);
      setExtractingReceiptId(null);
    }, EXTRACTION_DURATION_MS);
  };

  const activeTargetReceipt =
    state.receipts.find((r) => r.id === extractingReceiptId) ?? null;

  const beamTop = 10;
  const beamBottom = Math.max(36, frameHeight - 12);

  return (
    <section
      aria-label="Receipt scanner viewfinder"
      className="relative flex flex-col flex-1 min-h-0 w-full bg-[#0B0B0D] text-[#F6F5F0] px-3 sm:px-4 pt-1.5 sm:pt-2 pb-3 sm:pb-5 overflow-hidden select-none"
    >
      {/* Subtle monochrome optical sensor backdrop gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(246,245,240,0.06),transparent_65%)]"
      />

      {/* Top Viewfinder HUD */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-1 py-1 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0">
            <h1 className="text-[1rem] font-bold tracking-tight text-[#F6F5F0] leading-tight">
              SplitTap
            </h1>
            <p className="font-mono text-[0.5625rem] uppercase tracking-[0.08em] text-[#9E9EA6] leading-tight">
              Owner · Oishee
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider text-[#D4D3CE] shrink-0">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${
                isExtracting
                  ? "bg-[#F6F5F0]"
                  : scanPaused
                    ? "bg-[#6E6E73]"
                    : "bg-[#F6F5F0]/85"
              }`}
            />
            {isExtracting ? "OCR Active" : "Auto-Align"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setScanPaused((prev) => !prev)}
          aria-label={scanPaused ? "Resume scan animation" : "Pause scan animation"}
          className="tactile-target inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full border border-white/15 bg-white/[0.06] text-[0.6875rem] font-medium text-[#E4E2DA] hover:bg-white/[0.12] transition-colors cursor-pointer"
        >
          {scanPaused ? (
            <>
              <Play className="w-3 h-3" aria-hidden="true" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-3 h-3" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>

      {/* Central Optical Viewfinder Framing Area */}
      <div className="relative z-10 flex-1 min-h-0 my-1.5 sm:my-2.5 flex flex-col">
        <div
          ref={frameRef}
          className="relative flex-1 w-full min-h-0 rounded-2xl border border-white/[0.1] bg-[#08080A]/90 overflow-hidden"
        >
          {/* Subtle Live 3x3 Viewfinder Grid Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="border-[0.5px] border-white/[0.055]"
              />
            ))}
          </div>

          {/* Faint Ghost Receipt Silhouette inside the frame for spatial affordance */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[10%] inset-y-[9%] rounded-lg border border-dashed border-white/[0.1] bg-white/[0.015] flex flex-col justify-between p-4"
          >
            <div className="space-y-2 opacity-30">
              <div className="h-2 w-24 mx-auto rounded-full bg-white/40" />
              <div className="h-1.5 w-32 mx-auto rounded-full bg-white/25" />
              <div className="pt-3 space-y-2.5">
                <div className="flex justify-between gap-4">
                  <div className="h-1.5 w-28 rounded-full bg-white/30" />
                  <div className="h-1.5 w-10 rounded-full bg-white/30" />
                </div>
                <div className="flex justify-between gap-4">
                  <div className="h-1.5 w-24 rounded-full bg-white/25" />
                  <div className="h-1.5 w-10 rounded-full bg-white/25" />
                </div>
                <div className="flex justify-between gap-4">
                  <div className="h-1.5 w-32 rounded-full bg-white/25" />
                  <div className="h-1.5 w-10 rounded-full bg-white/25" />
                </div>
                <div className="flex justify-between gap-4">
                  <div className="h-1.5 w-20 rounded-full bg-white/20" />
                  <div className="h-1.5 w-10 rounded-full bg-white/20" />
                </div>
              </div>
            </div>

            <div className="space-y-2 opacity-25 border-t border-white/15 pt-3">
              <div className="flex justify-between">
                <div className="h-1.5 w-16 rounded-full bg-white/30" />
                <div className="h-1.5 w-12 rounded-full bg-white/30" />
              </div>
              <div className="flex justify-between">
                <div className="h-2 w-20 rounded-full bg-white/45" />
                <div className="h-2 w-14 rounded-full bg-white/45" />
              </div>
            </div>
          </div>

          {/* Minimalist White Corner-Bracket Framing Guides */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4"
          >
            <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#F6F5F0] rounded-tl-[3px]" />
            <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#F6F5F0] rounded-tr-[3px]" />
            <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#F6F5F0] rounded-bl-[3px]" />
            <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#F6F5F0] rounded-br-[3px]" />
          </div>

          {/* OCR Bounding-Box Highlights (650ms extraction micro-sequence) */}
          <AnimatePresence>
            {isExtracting ? (
              <motion.div
                key="ocr-detection-overlay"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.14 } }}
                className="pointer-events-none absolute inset-0"
              >
                {OCR_DETECTION_BOXES.map((box) => (
                  <motion.div
                    key={box.id}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: [0, 0.95, 0.72], scale: 1 }}
                    transition={{
                      duration: 0.42,
                      delay: box.delay,
                      ease: "easeOut",
                    }}
                    style={{
                      top: box.top,
                      left: box.left,
                      width: box.width,
                      height: box.height,
                    }}
                    className="absolute rounded-md border border-[#F6F5F0]/85 bg-[#F6F5F0]/[0.08] shadow-[0_0_20px_rgba(246,245,240,0.16)]"
                  >
                    <span className="inline-block -translate-y-4 px-1.5 py-0.5 rounded bg-[#F6F5F0] text-[#111113] font-mono text-[0.5625rem] font-semibold tracking-wider">
                      {box.tag}
                    </span>
                  </motion.div>
                ))}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* 2px Glowing Scan Beam (loops smoothly idle; sweeps once rapidly on extract) */}
          {isExtracting ? (
            <motion.div
              key={`extract-beam-${extractingReceiptId}`}
              aria-hidden="true"
              initial={{ y: beamTop, opacity: 0.95 }}
              animate={{ y: beamBottom, opacity: [0.95, 1, 0.25] }}
              transition={{
                duration: prefersReducedMotion ? 0.15 : 0.48,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pointer-events-none absolute inset-x-5 top-0 h-[2px] rounded-full bg-[#F6F5F0] shadow-[0_0_16px_3px_rgba(246,245,240,0.85)]"
            >
              <div className="absolute inset-x-0 -top-6 h-6 bg-gradient-to-t from-[#F6F5F0]/20 to-transparent" />
            </motion.div>
          ) : !scanPaused && !prefersReducedMotion ? (
            <motion.div
              key="idle-beam"
              aria-hidden="true"
              initial={{ y: beamTop }}
              animate={{ y: [beamTop, beamBottom] }}
              transition={{
                duration: 2.3,
                repeat: Infinity,
                repeatType: "reverse",
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute inset-x-5 top-0 h-[2px] rounded-full bg-[#F6F5F0] shadow-[0_0_14px_2px_rgba(246,245,240,0.72)]"
            >
              <div className="absolute inset-x-0 -top-4 h-4 bg-gradient-to-t from-[#F6F5F0]/15 to-transparent" />
            </motion.div>
          ) : (
            <div
              aria-hidden="true"
              style={{ transform: `translateY(${Math.round(frameHeight * 0.42)}px)` }}
              className="pointer-events-none absolute inset-x-5 top-0 h-[2px] rounded-full bg-[#F6F5F0]/65 shadow-[0_0_10px_1px_rgba(246,245,240,0.4)]"
            />
          )}

          {/* Viewfinder Center Prompt / Extraction Status Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#121216]/88 px-3 py-1.5 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
            >
              {isExtracting ? (
                <>
                  <Sparkles
                    className="w-3.5 h-3.5 text-[#F6F5F0] motion-safe:animate-pulse"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[0.75rem] font-medium text-[#F6F5F0] tabular-nums">
                    Extracting items
                    {activeTargetReceipt
                      ? ` · ${activeTargetReceipt.title}`
                      : ""}
                    ...
                  </span>
                </>
              ) : (
                <>
                  <ReceiptText
                    className="w-3.5 h-3.5 text-[#C8C8CE]"
                    aria-hidden="true"
                  />
                  <span className="text-[0.75rem] font-medium text-[#E4E2DA]">
                    Align receipt inside frame
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Thumb-Zone Control Area */}
      <div className="relative z-10 shrink-0 flex flex-col items-center gap-2.5 sm:gap-3.5 pt-1">
        {/* 3 Tactile Glassmorphic Quick-Load Preset Pills */}
        <div
          role="group"
          aria-label="Quick-load receipt presets"
          className="w-full flex flex-wrap items-center justify-center gap-1.5"
        >
          {PRESET_PILLS.map((preset) => {
            const isTarget = extractingReceiptId === preset.receiptId;
            return (
              <motion.button
                key={preset.receiptId}
                type="button"
                whileTap={isExtracting ? undefined : { scale: 0.95 }}
                onClick={() => triggerCapture(preset.receiptId)}
                aria-disabled={isExtracting}
                className={`inline-flex items-center whitespace-nowrap min-h-9 sm:min-h-8 px-2.5 sm:px-3 py-1 rounded-full border backdrop-blur-md text-[0.6875rem] sm:text-[0.75rem] font-medium tabular-nums transition-colors ${
                  isTarget
                    ? "border-[#F6F5F0] bg-[#F6F5F0] text-[#111113]"
                    : isExtracting
                      ? "border-white/10 bg-white/[0.04] text-[#6E6E73] cursor-not-allowed"
                      : "border-white/15 bg-white/[0.08] text-[#F6F5F0] hover:bg-white/[0.15] cursor-pointer"
                }`}
              >
                {preset.label}
              </motion.button>
            );
          })}
        </div>

        {/* Circular Tactile Camera Shutter Button with Spring Press Feedback */}
        <div className="flex flex-col items-center gap-1.5">
          <motion.button
            type="button"
            aria-label="Capture receipt (loads Friday Dinner)"
            aria-disabled={isExtracting}
            whileHover={isExtracting ? undefined : { scale: 1.03 }}
            whileTap={isExtracting ? undefined : { scale: 0.9 }}
            transition={{ type: "spring", stiffness: 520, damping: 28 }}
            onClick={() => triggerCapture("friday-dinner")}
            className={`relative flex items-center justify-center w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full border-[3px] p-1 transition-colors ${
              isExtracting
                ? "border-white/40 cursor-wait"
                : "border-[#F6F5F0] cursor-pointer shadow-[0_0_28px_rgba(246,245,240,0.18)]"
            }`}
          >
            <span
              className={`flex items-center justify-center w-full h-full rounded-full transition-colors ${
                isExtracting ? "bg-[#D4D3CE]" : "bg-[#F6F5F0]"
              }`}
            >
              <Camera
                className="w-5 h-5 text-[#111113]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </motion.button>
          <span className="text-[0.6875rem] font-medium tracking-wide text-[#9E9EA6]">
            {isExtracting ? "Processing receipt..." : "Tap shutter to capture"}
          </span>
        </div>
      </div>
    </section>
  );
}
