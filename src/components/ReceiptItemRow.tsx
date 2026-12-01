"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ChevronDown,
  GripVertical,
  Hand,
  Minus,
  Plus,
  Split,
  Trash2,
} from "lucide-react";
import { formatTaka, roundCurrency } from "@/store/useSplitStore";
import type { Contact, ItemBreakdown, ReceiptItem } from "@/types/split";

export interface ReceiptItemRowProps {
  index: number;
  breakdown: ItemBreakdown;
  activeFriends: Contact[];
  isSelected: boolean;
  isQtyExpanded: boolean;
  isBeingDragged: boolean;
  isContactDropTarget: boolean;
  showOnboardingHint: boolean;
  onSelectToggle: (itemId: string) => void;
  onToggleQtyTray: (itemId: string) => void;
  onStartDrag: (
    item: ReceiptItem,
    lineTotal: number,
    clientX: number,
    clientY: number
  ) => void;
  onSwipeClear: (item: ReceiptItem) => void;
  onSplitAllSeated: (itemId: string) => void;
  onAdjustQuantity: (itemId: string, friendId: string, delta: number) => void;
  onUserInteract: () => void;
}

const SWIPE_COMMIT_PX = -64;

export function ReceiptItemRow({
  index,
  breakdown,
  activeFriends,
  isSelected,
  isQtyExpanded,
  isBeingDragged,
  isContactDropTarget,
  showOnboardingHint,
  onSelectToggle,
  onToggleQtyTray,
  onStartDrag,
  onSwipeClear,
  onSplitAllSeated,
  onAdjustQuantity,
  onUserInteract,
}: ReceiptItemRowProps) {
  const { item, lineTotal, allocations, unassignedUnits, assignedUnits } =
    breakdown;
  const isMultiQty = item.quantity > 1;
  const isAssigned = breakdown.mode !== "unassigned";

  const swipeX = useMotionValue(0);
  const swipeRevealOpacity = useTransform(swipeX, [-90, -24, 0], [1, 0.75, 0]);
  const [isSwiping, setIsSwiping] = useState(false);

  const suppressNextClickRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handleRowPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('[data-no-row-gesture="true"]')) {
      return;
    }

    onUserInteract();

    const isGripHandle = Boolean(targetEl?.closest('[data-drag-handle="true"]'));
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerType = e.pointerType;
    let lastX = startX;
    let lastTime = performance.now();
    let vx = 0;
    let mode: "idle" | "swipe" | "drag" = "idle";
    let touchReadyForDrag = isGripHandle;

    let holdTimer: number | null = null;
    if (!isGripHandle && pointerType === "touch") {
      holdTimer = window.setTimeout(() => {
        touchReadyForDrag = true;
      }, 170);
    }

    const cleanup = () => {
      if (holdTimer !== null) {
        window.clearTimeout(holdTimer);
        holdTimer = null;
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      cleanupRef.current = null;
    };

    const startChipDrag = (cx: number, cy: number) => {
      mode = "drag";
      suppressNextClickRef.current = true;
      setIsSwiping(false);
      swipeX.set(0);
      cleanup();
      onStartDrag(item, lineTotal, cx, cy);
    };

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const dist = Math.hypot(dx, dy);

      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      vx = (moveEvent.clientX - lastX) / dt;
      lastX = moveEvent.clientX;
      lastTime = now;

      if (mode === "idle") {
        if (dist < 6) return;

        if (holdTimer !== null && !touchReadyForDrag) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }

        // Grip handle immediately detaches floating paper chip
        if (isGripHandle) {
          startChipDrag(moveEvent.clientX, moveEvent.clientY);
          return;
        }

        // Swipe-left to unassign when assigned & horizontal leftward motion dominates
        if (isAssigned && dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          mode = "swipe";
          suppressNextClickRef.current = true;
          setIsSwiping(true);
          swipeX.set(Math.max(-108, Math.min(0, dx)));
          return;
        }

        // Mouse drag or post-hold touch drag detaches floating paper chip
        if (pointerType === "mouse" || touchReadyForDrag) {
          startChipDrag(moveEvent.clientX, moveEvent.clientY);
          return;
        }

        // Otherwise allow native vertical scroll (`touch-action: pan-y`)
        cleanup();
        return;
      }

      if (mode === "swipe") {
        swipeX.set(Math.max(-108, Math.min(0, dx)));
      }
    };

    const finishSwipe = () => {
      const currentX = swipeX.get();
      setIsSwiping(false);
      if (currentX <= SWIPE_COMMIT_PX || vx < -0.38) {
        animate(swipeX, 0, { type: "spring", stiffness: 420, damping: 32 });
        onSwipeClear(item);
      } else {
        animate(swipeX, 0, { type: "spring", stiffness: 440, damping: 32 });
      }
    };

    const onUp = () => {
      cleanup();
      if (mode === "swipe") {
        finishSwipe();
        window.requestAnimationFrame(() => {
          suppressNextClickRef.current = false;
        });
      } else if (mode === "drag") {
        window.requestAnimationFrame(() => {
          suppressNextClickRef.current = false;
        });
      }
    };

    const onCancel = () => {
      cleanup();
      if (mode === "swipe") {
        setIsSwiping(false);
        animate(swipeX, 0, { type: "spring", stiffness: 440, damping: 32 });
      }
      suppressNextClickRef.current = false;
    };

    cleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handleRowClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    onUserInteract();
    onSelectToggle(item.id);
  };

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && targetEl !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onUserInteract();
      onSelectToggle(item.id);
    }
  };

  const assignedFriendsList = activeFriends.filter((f) => f.id in allocations);
  const sharedSummaryBadge =
    breakdown.mode === "fractional" && assignedFriendsList.length > 0
      ? allocations[assignedFriendsList[0].id]?.shareLabel
      : null;

  return (
    <li
      data-receipt-item-id={item.id}
      className="relative overflow-hidden border-b border-[#E4E2DA] last:border-b-0"
    >
      {/* Swipe-Left Reveal Underlay ("Clear") */}
      {isAssigned ? (
        <motion.div
          aria-hidden="true"
          style={{ opacity: swipeRevealOpacity }}
          className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-[#E5484D] text-[#FFFFFF] flex items-center justify-end pr-3.5 gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />
          <span className="text-[0.6875rem] font-bold uppercase tracking-wider">
            Clear
          </span>
        </motion.div>
      ) : null}

      {/* Foreground Swipeable Thermal Paper Row */}
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={`${item.quantity} times ${item.name}, ${formatTaka(lineTotal)}. ${
          isAssigned
            ? `Assigned to ${assignedFriendsList.map((f) => f.shortName).join(", ")}.`
            : "Unassigned."
        } Tap to select for split, or drag to a friend.`}
        onPointerDown={handleRowPointerDown}
        onClick={handleRowClick}
        onKeyDown={handleRowKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        style={{ x: swipeX, touchAction: "pan-y" }}
        animate={{
          opacity: isBeingDragged ? 0.42 : 1,
          scale: isBeingDragged ? 0.985 : 1,
        }}
        transition={{ duration: 0.14 }}
        className={`touch-no-callout relative z-10 px-2 py-2.5 transition-colors select-none outline-none ${
          isContactDropTarget
            ? "bg-[#ECEAE2] ring-2 ring-inset ring-[#111113]"
            : isSelected
              ? "bg-[#FAF9F5] ring-2 ring-inset ring-[#111113] shadow-[0_6px_14px_rgba(17,17,19,0.08)]"
              : isSwiping
                ? "bg-[#F6F5F0]"
                : "bg-[#F6F5F0] hover:bg-[#FAF9F5]"
        }`}
      >
        {isContactDropTarget ? (
          <div className="mb-1 text-[0.625rem] font-bold uppercase tracking-wider text-[#111113]">
            Drop to seat &amp; assign item
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 min-w-0">
            {/* Tactile Drag Handle */}
            <span
              data-drag-handle="true"
              aria-hidden="true"
              style={{ touchAction: "none" }}
              className="mt-0.5 p-0.5 -ml-1 rounded text-[#9E9EA6] hover:text-[#111113] cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                {isMultiQty ? (
                  <button
                    type="button"
                    data-no-row-gesture="true"
                    aria-expanded={isQtyExpanded}
                    aria-label={`Adjust unit quantities for ${item.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUserInteract();
                      onToggleQtyTray(item.id);
                    }}
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border font-mono text-[0.6875rem] font-bold tabular-nums transition-colors cursor-pointer ${
                      isQtyExpanded
                        ? "bg-[#111113] text-[#F6F5F0] border-[#111113]"
                        : "bg-[#FAF9F5] text-[#111113] border-[#CFCBC0] hover:border-[#111113]"
                    }`}
                  >
                    <span>{item.quantity}×</span>
                    <ChevronDown
                      className={`w-2.5 h-2.5 transition-transform duration-150 ${
                        isQtyExpanded ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <span className="font-mono text-[0.75rem] font-semibold text-[#6E6E73] tabular-nums shrink-0">
                    {item.quantity}×
                  </span>
                )}

                <span className="text-[0.8125rem] font-semibold text-[#111113] leading-snug">
                  {item.name}
                </span>
              </div>

              {/* Assignment Stamps / Unassigned Label */}
              <div className="flex flex-wrap items-center gap-1">
                {assignedFriendsList.length === 0 ? (
                  <span className="text-[0.6875rem] text-[#6E6E73]">
                    {isSelected ? "Tap avatars below to split" : "Unassigned"}
                  </span>
                ) : (
                  <>
                    <AnimatePresence initial={false}>
                      {assignedFriendsList.map((f) => {
                        const alloc = allocations[f.id];
                        return (
                          <motion.span
                            key={f.id}
                            initial={{ scale: 0.55, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.55, opacity: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 460,
                              damping: 24,
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E4E2DA] bg-[#FAF9F5] pl-1 pr-1.5 py-0.5 text-[0.625rem] font-semibold text-[#111113]"
                          >
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: f.color }}
                            />
                            <span>{f.initials}</span>
                            {breakdown.mode === "quantity" ? (
                              <span className="font-mono text-[#6E6E73] tabular-nums">
                                {roundCurrency(alloc.units ?? 0)}/{item.quantity}
                              </span>
                            ) : null}
                          </motion.span>
                        );
                      })}
                    </AnimatePresence>

                    {sharedSummaryBadge ? (
                      <span className="inline-flex items-center rounded-full bg-[#111113] px-1.5 py-0.5 font-mono text-[0.5625rem] font-semibold text-[#F6F5F0] tabular-nums">
                        {sharedSummaryBadge}
                      </span>
                    ) : null}

                    {breakdown.mode === "quantity" && unassignedUnits > 0.001 ? (
                      <span className="font-mono text-[0.625rem] text-[#6E6E73] tabular-nums">
                        · {roundCurrency(unassignedUnits)}/{item.quantity} left
                      </span>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0 pl-1">
            <span className="block font-mono text-[0.8125rem] font-semibold text-[#111113] tabular-nums">
              {formatTaka(lineTotal, { alwaysDecimals: false })}
            </span>
            {isMultiQty ? (
              <span className="block font-mono text-[0.625rem] text-[#6E6E73] tabular-nums">
                @{formatTaka(item.unitPrice, { alwaysDecimals: false })}
              </span>
            ) : null}
          </div>
        </div>

        {/* Selected Micro-Hint & Accessible Actions Bar (Tap-to-Split + Clear fallback) */}
        <AnimatePresence initial={false}>
          {isSelected ? (
            <motion.div
              key="selected-hint"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="mt-2 pt-1.5 border-t border-dashed border-[#E4E2DA] flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <span className="text-[0.6875rem] font-semibold text-[#111113]">
                  Tap avatars below to split
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-no-row-gesture="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUserInteract();
                      onSplitAllSeated(item.id);
                    }}
                    className="inline-flex items-center gap-1 min-h-6 px-2 rounded-full border border-[#111113]/25 bg-[#F6F5F0] hover:bg-[#ECEAE2] text-[0.625rem] font-semibold text-[#111113] cursor-pointer"
                  >
                    <Split className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>All ({activeFriends.length})</span>
                  </button>
                  {isAssigned ? (
                    <button
                      type="button"
                      data-no-row-gesture="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUserInteract();
                        onSwipeClear(item);
                      }}
                      aria-label={`Clear assignment for ${item.name}`}
                      className="inline-flex items-center gap-1 min-h-6 px-2 rounded-full border border-[#E5484D]/40 text-[0.625rem] font-semibold text-[#B42318] hover:bg-[#FEE4E2] cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Inline Multi-Quantity Stepper Tray (quantity > 1) */}
        <AnimatePresence initial={false}>
          {isMultiQty && isQtyExpanded ? (
            <motion.div
              key="qty-tray"
              data-no-row-gesture="true"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="mt-2 rounded-lg border border-[#E4E2DA] bg-[#FAF9F5] p-2 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[0.625rem] font-semibold text-[#6E6E73]">
                  <span className="uppercase tracking-wider">
                    Per-Friend Quantity
                  </span>
                  <span className="font-mono tabular-nums text-[#111113]">
                    {roundCurrency(assignedUnits)}/{item.quantity} assigned ·{" "}
                    {roundCurrency(unassignedUnits)} left
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1">
                  {activeFriends.map((friend) => {
                    const alloc = allocations[friend.id];
                    const qty =
                      breakdown.mode === "quantity" ? alloc?.units ?? 0 : 0;
                    const canIncrement = unassignedUnits > 0.001;

                    return (
                      <div
                        key={friend.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-[#E4E2DA] bg-[#F6F5F0] px-2 py-1"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: friend.color }}
                          />
                          <span className="text-[0.75rem] font-semibold text-[#111113] truncate">
                            {friend.shortName}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (qty <= 0) return;
                              onUserInteract();
                              onAdjustQuantity(item.id, friend.id, -1);
                            }}
                            aria-disabled={qty <= 0}
                            aria-label={`Decrease ${item.name} count for ${friend.shortName}`}
                            className={`w-8 h-8 sm:w-6 sm:h-6 rounded border flex items-center justify-center transition-colors ${
                              qty > 0
                                ? "border-[#CFCBC0] bg-[#FAF9F5] text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                : "border-[#E4E2DA] text-[#C2BFB5] cursor-not-allowed"
                            }`}
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>

                          <span className="w-5 text-center font-mono text-[0.75rem] font-bold text-[#111113] tabular-nums">
                            {qty}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              if (
                                breakdown.mode === "quantity" &&
                                !canIncrement
                              ) {
                                return;
                              }
                              onUserInteract();
                              onAdjustQuantity(item.id, friend.id, 1);
                            }}
                            aria-disabled={
                              breakdown.mode === "quantity" ? !canIncrement : false
                            }
                            aria-label={`Increase ${item.name} count for ${friend.shortName}`}
                            className={`w-8 h-8 sm:w-6 sm:h-6 rounded border flex items-center justify-center transition-colors ${
                              breakdown.mode !== "quantity" || canIncrement
                                ? "border-[#CFCBC0] bg-[#FAF9F5] text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                : "border-[#E4E2DA] text-[#C2BFB5] cursor-not-allowed"
                            }`}
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* First-Time 2.5s Onboarding Ghost-Hand / Pulse Hint on Item #1 */}
        <AnimatePresence>
          {showOnboardingHint && index === 0 ? (
            <motion.div
              key="onboarding-hint"
              aria-hidden="true"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: [0, 6, 0] }}
              exit={{ opacity: 0, y: 4, transition: { duration: 0.2 } }}
              transition={{
                opacity: { duration: 0.22 },
                y: { duration: 1.1, repeat: Infinity, ease: "easeInOut" },
              }}
              className="pointer-events-none mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#111113] px-2.5 py-1 text-[0.625rem] font-semibold text-[#F6F5F0] shadow-md"
            >
              <Hand className="w-3 h-3" />
              <span>Drag to dock or tap to split</span>
              <ArrowDown className="w-3 h-3" />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </li>
  );
}
