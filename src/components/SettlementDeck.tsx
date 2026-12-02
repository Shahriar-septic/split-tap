"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { ReceiptPaper } from "@/components/ReceiptPaper";
import { COLLECTOR_BKASH_HANDLE } from "@/data/presets";
import {
  formatTaka,
  getAvatarContrastInk,
  useSplitStore,
} from "@/store/useSplitStore";
import type { FriendSplitSummary, ShowcaseStage } from "@/types/split";

const UNICODE_FRACTIONS: Record<string, string> = {
  "1/2": "½",
  "1/3": "⅓",
  "2/3": "⅔",
  "1/4": "¼",
  "3/4": "¾",
  "1/5": "⅕",
  "2/5": "⅖",
  "3/5": "⅗",
  "4/5": "⅘",
  "1/6": "⅙",
  "5/6": "⅚",
  "1/8": "⅛",
};

function formatSharePrefix(shareLabel: string): string {
  if (shareLabel === "Full") return "";
  return `${UNICODE_FRACTIONS[shareLabel] ?? shareLabel} `;
}

function buildShareText({
  friendSummary,
  receiptTitle,
  venue,
  vatRate,
  serviceChargeRate,
  tipRate,
  feeSplitMode,
  collectorName,
  collectorHandle,
}: {
  friendSummary: FriendSplitSummary;
  receiptTitle: string;
  venue: string;
  vatRate: number;
  serviceChargeRate: number;
  tipRate: number;
  feeSplitMode: string;
  collectorName: string;
  collectorHandle: string;
}): string {
  const lines: string[] = [
    `SplitTap · ${receiptTitle} (${venue})`,
    `For: ${friendSummary.contact.name}`,
    "",
  ];

  if (friendSummary.assignedItems.length === 0) {
    lines.push("• No items assigned");
  } else {
    for (const item of friendSummary.assignedItems) {
      const prefix = formatSharePrefix(item.shareLabel);
      lines.push(
        `• ${prefix}${item.name} — ${formatTaka(item.amount, {
          alwaysDecimals: false,
        })}`
      );
    }
  }

  lines.push("");
  lines.push(`Subtotal: ${formatTaka(friendSummary.itemSubtotal)}`);
  if (vatRate > 0 || friendSummary.vat > 0) {
    lines.push(
      `VAT (${vatRate}%, ${feeSplitMode}): ${formatTaka(friendSummary.vat)}`
    );
  }
  if (serviceChargeRate > 0 || friendSummary.serviceCharge > 0) {
    lines.push(
      `Service (${serviceChargeRate}%): ${formatTaka(
        friendSummary.serviceCharge
      )}`
    );
  }
  if (tipRate > 0 || friendSummary.tip > 0) {
    lines.push(`Tip (${tipRate}%): ${formatTaka(friendSummary.tip)}`);
  }
  lines.push(`Total Due: ${formatTaka(friendSummary.total)}`);
  lines.push(`Pay to ${collectorName}: ${collectorHandle}`);
  if (friendSummary.isPaid) {
    lines.push("Status: SETTLED");
  }

  return lines.join("\n");
}

export function SettlementDeck() {
  const {
    state,
    summary,
    canUndo,
    undoDepth,
    togglePaidFriend,
    undo,
    setStage,
    resetDemo,
  } = useSplitStore();

  const { receipt, config, friendSummaries } = summary;

  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedFriendId, setCopiedFriendId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const paidCount = useMemo(
    () => friendSummaries.filter((f) => f.isPaid).length,
    [friendSummaries]
  );

  const collector = useMemo(
    () =>
      state.present.contacts.find((c) => c.isSelf) ?? state.present.contacts[0],
    [state.present.contacts]
  );

  const safeActiveIndex = Math.min(
    activeIndex,
    Math.max(0, friendSummaries.length - 1)
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const scrollToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(
        0,
        Math.min(friendSummaries.length - 1, index)
      );
      const track = trackRef.current;
      const slide = slideRefs.current[clamped];
      if (!track || !slide) return;

      const targetLeft =
        slide.offsetLeft - (track.clientWidth - slide.clientWidth) / 2;
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reduce ? "auto" : "smooth",
      });
      setActiveIndex(clamped);
      const friend = friendSummaries[clamped]?.contact;
      if (friend) {
        setStatusMessage(
          `Showing ${friend.shortName}'s receipt, ${clamped + 1} of ${friendSummaries.length}.`
        );
      }
    },
    [friendSummaries]
  );

  const handleTrackScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const track = trackRef.current;
      if (!track) return;

      const center = track.scrollLeft + track.clientWidth / 2;
      let nearestIdx = 0;
      let nearestDist = Infinity;

      slideRefs.current.forEach((slide, idx) => {
        if (!slide) return;
        const slideCenter = slide.offsetLeft + slide.clientWidth / 2;
        const dist = Math.abs(slideCenter - center);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = idx;
        }
      });

      setActiveIndex((prev) => (prev === nearestIdx ? prev : nearestIdx));
    });
  };

  const handleCopyBreakdown = async (fs: FriendSplitSummary) => {
    const text = buildShareText({
      friendSummary: fs,
      receiptTitle: receipt.title,
      venue: receipt.venue,
      vatRate: config.vatRate,
      serviceChargeRate: config.serviceChargeRate,
      tipRate: config.tipRate,
      feeSplitMode: config.feeSplitMode,
      collectorName: collector?.shortName ?? "Oishee",
      collectorHandle: COLLECTOR_BKASH_HANDLE,
    });

    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }

    if (copied) {
      setCopiedFriendId(fs.contact.id);
      setStatusMessage(`Copied ${fs.contact.shortName}'s breakdown to clipboard.`);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedFriendId(null);
      }, 2000);
    } else {
      setStatusMessage("Copy failed. Clipboard access was blocked.");
    }
  };

  const settledRatio =
    friendSummaries.length > 0 ? paidCount / friendSummaries.length : 0;

  return (
    <div className="relative flex flex-col flex-1 min-h-0 bg-[#0B0B0D] text-[#F6F5F0] overflow-hidden">
      {/* Top Settlement Progress Bar */}
      <header className="shrink-0 px-3 sm:px-4 pt-1.5 pb-2.5 space-y-2 z-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setStage(3)}
              aria-label="Back to receipt split and modifiers"
              className="tactile-target inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full border border-white/15 bg-[#17171C] text-[0.6875rem] font-semibold text-[#E4E2DA] hover:bg-[#23232A] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3 h-3" aria-hidden="true" />
              <span>Edit</span>
            </button>

            <div className="min-w-0">
              <h1 className="text-[0.9375rem] font-bold tracking-tight text-[#F6F5F0] truncate">
                Settlement Deck
              </h1>
              <p className="font-mono text-[0.6875rem] text-[#C8C8CE] tabular-nums">
                {paidCount} of {friendSummaries.length} Settled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (canUndo) undo();
              }}
              aria-disabled={!canUndo}
              aria-label={`Undo (${undoDepth} available)`}
              className={`tactile-target inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full border text-[0.6875rem] font-semibold transition-colors ${
                canUndo
                  ? "border-white/20 bg-[#18181D] text-[#F6F5F0] hover:bg-[#25252C] cursor-pointer"
                  : "border-white/10 bg-transparent text-[#6E6E73] cursor-not-allowed"
              }`}
            >
              <Undo2 className="w-3 h-3" aria-hidden="true" />
              <span className="font-mono tabular-nums">{undoDepth}</span>
            </button>

            <button
              type="button"
              onClick={resetDemo}
              aria-label="Reset Demo"
              className="md:hidden tactile-target inline-flex items-center justify-center min-h-8 min-w-8 rounded-full border border-white/20 bg-[#18181D] text-[#F6F5F0] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full rounded-full bg-white/[0.12] overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: settledRatio }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="h-full w-full origin-left rounded-full bg-[#10B981]"
          />
        </div>

        {/* Compact mobile-only stage bar */}
        <div
          role="group"
          aria-label="Mobile stage switcher"
          className="flex md:hidden items-center gap-1 pt-0.5"
        >
          {([1, 2, 3, 4] as ShowcaseStage[]).map((stage) => {
            const active = state.activeStage === stage;
            return (
              <button
                key={stage}
                type="button"
                aria-pressed={active}
                onClick={() => setStage(stage)}
                className={`flex-1 min-h-6 rounded-full font-mono text-[0.625rem] font-medium tabular-nums border ${
                  active
                    ? "bg-[#F6F5F0] text-[#111113] border-[#F6F5F0]"
                    : "bg-[#151519] text-[#B5B5BD] border-white/15"
                }`}
              >
                S{stage}
              </button>
            );
          })}
        </div>
      </header>

      {/* Horizontally Swipeable Individual Mini-Receipt Carousel */}
      <section
        aria-roledescription="carousel"
        aria-label="Individual friend mini-receipts"
        className="flex-1 min-h-0 flex flex-col justify-between pb-3"
      >
        {friendSummaries.length === 0 ? (
          <div className="flex-1 flex items-center justify-center px-6 text-center">
            <p className="text-[0.8125rem] text-[#9E9EA6]">
              No friends seated yet. Tap Edit to add friends and split items.
            </p>
          </div>
        ) : (
          <>
            <div
              ref={trackRef}
              tabIndex={0}
              role="group"
              aria-label="Mini-receipt slides"
              onScroll={handleTrackScroll}
              onKeyDown={(e) => {
                if (friendSummaries.length === 0) return;
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  scrollToSlide((safeActiveIndex + 1) % friendSummaries.length);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  scrollToSlide(
                    (safeActiveIndex - 1 + friendSummaries.length) %
                      friendSummaries.length
                  );
                } else if (e.key === "Home") {
                  e.preventDefault();
                  scrollToSlide(0);
                } else if (e.key === "End") {
                  e.preventDefault();
                  scrollToSlide(friendSummaries.length - 1);
                }
              }}
              style={{
                scrollSnapType: "x mandatory",
                overscrollBehaviorX: "contain",
                touchAction: "manipulation",
              }}
              className="flex-1 min-h-0 flex items-stretch gap-3 overflow-x-auto px-4 sm:px-5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6F5F0]"
            >
              {friendSummaries.map((fs, idx) => {
                const isActive = idx === safeActiveIndex;
                const ink = getAvatarContrastInk(fs.contact.color);
                const isCopied = copiedFriendId === fs.contact.id;

                return (
                  <div
                    key={fs.contact.id}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${idx + 1} of ${friendSummaries.length}: ${fs.contact.name}`}
                    style={{
                      flex: "0 0 88%",
                      scrollSnapAlign: "center",
                    }}
                    className="flex flex-col min-h-0"
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 18, scale: 0.94 }}
                      animate={{
                        opacity: 1,
                        y: isActive ? 0 : 4,
                        scale: isActive ? 1 : 0.94,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 340,
                        damping: 28,
                      }}
                      className="flex-1 min-h-0 flex flex-col"
                    >
                      <ReceiptPaper className="flex-1 min-h-0">
                        {/* Friend Accent Color Header Band */}
                        <div
                          className="px-4 py-3 flex items-center justify-between gap-2 shrink-0"
                          style={{
                            backgroundColor: fs.contact.color,
                            color: ink,
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-8 h-8 rounded-full border border-current/25 bg-black/10 flex items-center justify-center font-sans text-[0.75rem] font-bold shrink-0"
                            >
                              {fs.contact.initials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h2 className="text-[0.9375rem] font-bold leading-tight truncate">
                                  {fs.contact.name}
                                </h2>
                                {fs.contact.isSelf ? (
                                  <span className="shrink-0 rounded-full border border-current/35 bg-black/15 px-1.5 py-0.5 font-mono text-[0.5625rem] font-bold uppercase tracking-wider leading-none">
                                    Owner
                                  </span>
                                ) : null}
                              </div>
                              <p className="font-mono text-[0.625rem] opacity-85 truncate tabular-nums">
                                {fs.contact.paymentHandle}
                              </p>
                            </div>
                          </div>

                          <span className="font-mono text-[0.6875rem] font-semibold opacity-85 tabular-nums shrink-0">
                            {idx + 1}/{friendSummaries.length}
                          </span>
                        </div>

                        {/* Non-scrolling Stamp Overlay + Scrollable Mini-Receipt Body */}
                        <div className="relative flex-1 min-h-0 flex flex-col">
                          <AnimatePresence>
                            {fs.isPaid ? (
                              <motion.div
                                key="settled-stamp"
                                initial={{ scale: 1.65, opacity: 0, rotate: -18 }}
                                animate={{ scale: 1, opacity: 0.9, rotate: -12 }}
                                exit={{ scale: 1.25, opacity: 0 }}
                                transition={{
                                  type: "spring",
                                  stiffness: 520,
                                  damping: 20,
                                }}
                                aria-label="Settled status stamp"
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20 rounded-md border-[3px] border-[#047857] bg-[#F6F5F0]/85 px-2.5 sm:px-3 py-1 shadow-sm"
                              >
                                <span className="block border border-[#047857]/60 px-1.5 sm:px-2 py-0.5 font-mono text-[0.875rem] sm:text-[1rem] font-extrabold uppercase tracking-[0.18em] text-[#047857]">
                                  SETTLED
                                </span>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>

                          <div className="relative flex-1 min-h-0 flex flex-col justify-between overflow-y-auto receipt-scroll px-3.5 sm:px-4 py-3">

                          {/* Itemized Breakdown */}
                          <div className="space-y-2.5">
                            <div className="flex items-baseline justify-between text-[0.6875rem] text-[#6E6E73] pb-1.5 border-b border-dashed border-[#E4E2DA]">
                              <span className="font-semibold text-[#111113]">
                                {receipt.title}
                              </span>
                              <span className="font-mono tabular-nums">
                                {receipt.dateLabel}
                              </span>
                            </div>

                            {fs.assignedItems.length === 0 ? (
                              <p className="py-4 text-center text-[0.75rem] text-[#6E6E73]">
                                No items assigned to {fs.contact.shortName}.
                              </p>
                            ) : (
                              <ul className="divide-y divide-[#E4E2DA]">
                                {fs.assignedItems.map((it) => {
                                  const frac = formatSharePrefix(it.shareLabel);
                                  return (
                                    <li
                                      key={`${it.itemId}-${it.shareLabel}`}
                                      className="py-1.5 flex items-baseline justify-between gap-2 text-[0.75rem]"
                                    >
                                      <span className="font-medium text-[#111113] leading-snug min-w-0">
                                        {frac ? (
                                          <span className="font-mono font-bold mr-1 text-[#111113]">
                                            {frac}
                                          </span>
                                        ) : null}
                                        <span>{it.name}</span>
                                      </span>
                                      <span className="font-mono font-semibold text-[#111113] tabular-nums shrink-0">
                                        {formatTaka(it.amount)}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>

                          {/* Tax, Service, Tip & Grand Total */}
                          <div className="pt-3 mt-3 border-t border-dashed border-[#E4E2DA] space-y-2.5">
                            <dl className="space-y-1 text-[0.75rem]">
                              <div className="flex justify-between text-[#6E6E73]">
                                <dt>Items Subtotal</dt>
                                <dd className="font-mono tabular-nums text-[#111113]">
                                  {formatTaka(fs.itemSubtotal)}
                                </dd>
                              </div>
                              <div className="flex justify-between text-[#6E6E73]">
                                <dt>
                                  VAT ({config.vatRate}% ·{" "}
                                  {config.feeSplitMode === "proportional"
                                    ? "Prop"
                                    : "Equal"}
                                  )
                                </dt>
                                <dd className="font-mono tabular-nums">
                                  {formatTaka(fs.vat)}
                                </dd>
                              </div>
                              <div className="flex justify-between text-[#6E6E73]">
                                <dt>Service ({config.serviceChargeRate}%)</dt>
                                <dd className="font-mono tabular-nums">
                                  {formatTaka(fs.serviceCharge)}
                                </dd>
                              </div>
                              {config.tipRate > 0 || fs.tip > 0 ? (
                                <div className="flex justify-between text-[#6E6E73]">
                                  <dt>Tip ({config.tipRate}%)</dt>
                                  <dd className="font-mono tabular-nums">
                                    {formatTaka(fs.tip)}
                                  </dd>
                                </div>
                              ) : null}
                              <div className="flex justify-between items-baseline pt-1.5 border-t border-[#E4E2DA] text-[#111113]">
                                <dt className="text-[0.8125rem] font-bold">
                                  Grand Total
                                </dt>
                                <dd className="font-mono text-[1.125rem] font-extrabold tabular-nums">
                                  {formatTaka(fs.total)}
                                </dd>
                              </div>
                            </dl>

                            {/* Card Actions: Copy Share Text & Mark Paid */}
                            <div className="grid grid-cols-1 min-[345px]:grid-cols-2 gap-1.5 sm:gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleCopyBreakdown(fs)}
                                className={`min-h-9 min-w-0 px-2 rounded-lg border text-[0.625rem] sm:text-[0.65rem] font-semibold inline-flex items-center justify-center gap-1 leading-tight text-center transition-colors cursor-pointer ${
                                  isCopied
                                    ? "border-[#111113] bg-[#111113] text-[#F6F5F0]"
                                    : "border-[#CFCBC0] bg-[#FAF9F5] text-[#111113] hover:bg-[#ECEAE2]"
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check
                                      className="w-3.5 h-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Copied to clipboard</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy
                                      className="w-3.5 h-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Copy Share</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                aria-pressed={fs.isPaid}
                                onClick={() => togglePaidFriend(fs.contact.id)}
                                className={`min-h-9 min-w-0 px-2.5 rounded-lg border text-[0.6875rem] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                  fs.isPaid
                                    ? "border-[#047857] bg-[#047857] text-[#FFFFFF]"
                                    : "border-[#111113] bg-[#111113] text-[#F6F5F0] hover:bg-[#25252B]"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{fs.isPaid ? "Paid" : "Mark Paid"}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                        </div>
                      </ReceiptPaper>
                    </motion.div>
                  </div>
                );
              })}
            </div>

            {/* Carousel Controls & Slide Dots */}
            <div className="shrink-0 flex items-center justify-between px-4 pt-2">
              <button
                type="button"
                onClick={() =>
                  scrollToSlide(
                    (safeActiveIndex - 1 + friendSummaries.length) %
                      friendSummaries.length
                  )
                }
                aria-label="Previous friend receipt"
                className="tactile-target w-8 h-8 rounded-full border border-white/15 bg-[#16161B] text-[#F6F5F0] hover:bg-[#23232A] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <nav
                aria-label="Choose friend mini-receipt"
                className="flex items-center gap-1"
              >
                {friendSummaries.map((fs, idx) => {
                  const active = idx === safeActiveIndex;
                  return (
                    <button
                      key={fs.contact.id}
                      type="button"
                      aria-label={`View ${fs.contact.shortName} receipt (${idx + 1} of ${friendSummaries.length})`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => scrollToSlide(idx)}
                      className="min-w-6 min-h-6 flex items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`block h-2 rounded-full transition-all border ${
                          active
                            ? "w-6 border-[#F6F5F0]"
                            : "w-2 border-white/30"
                        }`}
                        style={{
                          backgroundColor: active
                            ? fs.contact.color
                            : "rgba(255,255,255,0.2)",
                        }}
                      />
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() =>
                  scrollToSlide((safeActiveIndex + 1) % friendSummaries.length)
                }
                aria-label="Next friend receipt"
                className="tactile-target w-8 h-8 rounded-full border border-white/15 bg-[#16161B] text-[#F6F5F0] hover:bg-[#23232A] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}

        <p role="status" aria-live="polite" className="sr-only">
          {statusMessage}
        </p>
      </section>
    </div>
  );
}
