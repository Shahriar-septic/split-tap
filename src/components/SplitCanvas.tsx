"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  RotateCcw,
  Scissors,
  Sparkles,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { ContactsDrawer } from "@/components/ContactsDrawer";
import { FriendDock, type DropDeltaEffect } from "@/components/FriendDock";
import { ReceiptItemRow } from "@/components/ReceiptItemRow";
import { ReceiptModifiers } from "@/components/ReceiptModifiers";
import { ReceiptPaper } from "@/components/ReceiptPaper";
import { TearToSettleBar } from "@/components/TearToSettleBar";
import { formatTaka, useSplitStore } from "@/store/useSplitStore";
import type { ReceiptItem, ShowcaseStage } from "@/types/split";

interface ActiveItemDrag {
  item: ReceiptItem;
  lineTotal: number;
}

interface ToastState {
  id: number;
  message: string;
}

export interface SplitCanvasProps {
  animatePrintOnMount?: boolean;
  defaultDrawerOpen?: boolean;
  initialShowOnboardingHint?: boolean;
  scrollToModifiersOnMount?: boolean;
}

export function SplitCanvas({
  animatePrintOnMount = false,
  defaultDrawerOpen = false,
  initialShowOnboardingHint = true,
  scrollToModifiersOnMount = true,
}: SplitCanvasProps) {
  const {
    state,
    summary,
    canUndo,
    undoDepth,
    selectReceipt,
    removeFriend,
    assignItemSingle,
    toggleFractionalSplit,
    adjustQuantityDelta,
    splitItemEqually,
    splitRemainingEvenly,
    clearItemAssignment,
    undo,
    setStage,
    resetDemo,
  } = useSplitStore();

  const isStageThree = state.activeStage === 3;

  const {
    receipt,
    config,
    activeFriends,
    itemBreakdowns,
    friendSummaries,
    receiptSubtotal,
    unassignedTotal,
    vatAmount,
    serviceChargeAmount,
    tipAmount,
    receiptGrandTotal,
    unassignedGrandTotal,
    isFullyAssigned,
  } = summary;

  const dockRef = useRef<HTMLDivElement>(null);
  const dropSlotRef = useRef<HTMLButtonElement>(null);
  const receiptScrollRef = useRef<HTMLDivElement>(null);
  const avatarRefs = useRef<Map<string, HTMLElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);
  const deltaTimerRef = useRef<number | null>(null);
  const tearTimerRef = useRef<number | null>(null);
  const seqRef = useRef<number>(0);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(defaultDrawerOpen);
  const [isDockDropActive, setIsDockDropActive] = useState(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [expandedQtyItemId, setExpandedQtyItemId] = useState<string | null>(
    null
  );
  const [activeDrag, setActiveDrag] = useState<ActiveItemDrag | null>(null);
  const [dragHoveredFriendId, setDragHoveredFriendId] = useState<string | null>(
    null
  );
  const [dropDelta, setDropDelta] = useState<DropDeltaEffect | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [liveNotice, setLiveNotice] = useState<string>("");
  const [showOnboardingHint, setShowOnboardingHint] = useState<boolean>(
    initialShowOnboardingHint
  );
  const [isTearing, setIsTearing] = useState<boolean>(false);

  // Floating paper chip motion values (velocity-driven 3°–6° tilt)
  const chipX = useMotionValue(0);
  const chipY = useMotionValue(0);
  const chipRotateTarget = useMotionValue(0);
  const chipRotate = useSpring(chipRotateTarget, {
    stiffness: 340,
    damping: 22,
  });

  // First-time 2.5s onboarding hint timer
  useEffect(() => {
    if (isStageThree || !initialShowOnboardingHint) return;
    const id = window.setTimeout(() => {
      setShowOnboardingHint(false);
    }, 2500);
    return () => window.clearTimeout(id);
  }, [isStageThree, initialShowOnboardingHint]);

  // Scroll strictly inside the receipt container when Stage 3 modifiers finish expanding
  useEffect(() => {
    if (!isStageThree || !scrollToModifiersOnMount) return;
    const scrollBottom = () => {
      const container = receiptScrollRef.current;
      if (!container) return;
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: reduce || !animatePrintOnMount ? "auto" : "smooth",
      });
    };
    const id1 = window.setTimeout(scrollBottom, 90);
    const id2 = window.setTimeout(scrollBottom, 280);
    return () => {
      window.clearTimeout(id1);
      window.clearTimeout(id2);
    };
  }, [isStageThree, scrollToModifiersOnMount, animatePrintOnMount]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (deltaTimerRef.current !== null) {
        window.clearTimeout(deltaTimerRef.current);
      }
      if (tearTimerRef.current !== null) {
        window.clearTimeout(tearTimerRef.current);
      }
      dragCleanupRef.current?.();
    };
  }, []);

  const dismissOnboardingHint = useCallback(() => {
    setShowOnboardingHint((prev) => (prev ? false : prev));
  }, []);

  const showUndoToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    seqRef.current += 1;
    setToast({ id: seqRef.current, message });
    setLiveNotice(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const registerAvatarRef = useCallback(
    (friendId: string, el: HTMLElement | null) => {
      if (el) {
        avatarRefs.current.set(friendId, el);
      } else {
        avatarRefs.current.delete(friendId);
      }
    },
    []
  );

  const hitTestAvatar = useCallback(
    (clientX: number, clientY: number): string | null => {
      let bestId: string | null = null;
      let bestDist = Infinity;

      for (const [friendId, el] of avatarRefs.current.entries()) {
        const r = el.getBoundingClientRect();
        const pad = 12;
        if (
          clientX >= r.left - pad &&
          clientX <= r.right + pad &&
          clientY >= r.top - pad &&
          clientY <= r.bottom + pad
        ) {
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const dist = Math.hypot(clientX - cx, clientY - cy);
          if (dist < bestDist) {
            bestDist = dist;
            bestId = friendId;
          }
        }
      }
      return bestId;
    },
    []
  );

  const handleStartItemDrag = useCallback(
    (
      item: ReceiptItem,
      lineTotal: number,
      clientX: number,
      clientY: number
    ) => {
      dragCleanupRef.current?.();
      dismissOnboardingHint();
      setIsDrawerOpen(false);
      setSelectedItemId(null);

      const clampChipX = (x: number) =>
        typeof window !== "undefined" && window.innerWidth < 768
          ? Math.max(96, Math.min(window.innerWidth - 96, x))
          : x;

      chipX.set(clampChipX(clientX));
      chipY.set(clientY);
      chipRotateTarget.set(0);
      setActiveDrag({ item, lineTotal });

      let lastX = clientX;
      let lastTime = performance.now();
      let smoothedVx = 0;
      let currentHoveredId = hitTestAvatar(clientX, clientY);
      setDragHoveredFriendId(currentHoveredId);

      const onMove = (ev: PointerEvent) => {
        chipX.set(clampChipX(ev.clientX));
        chipY.set(ev.clientY);

        const now = performance.now();
        const dt = Math.max(8, now - lastTime);
        const instantVx = (ev.clientX - lastX) / dt;
        smoothedVx = smoothedVx * 0.6 + instantVx * 0.4;
        lastX = ev.clientX;
        lastTime = now;

        // Subtle 3° to 6° tilt proportional to horizontal velocity
        if (Math.abs(smoothedVx) < 0.03) {
          chipRotateTarget.set(0);
        } else {
          const magnitude = Math.min(6, 3 + Math.abs(smoothedVx) * 2.2);
          chipRotateTarget.set(Math.sign(smoothedVx) * magnitude);
        }

        const nextHit = hitTestAvatar(ev.clientX, ev.clientY);
        if (nextHit !== currentHoveredId) {
          currentHoveredId = nextHit;
          setDragHoveredFriendId(nextHit);
        }
      };

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        cleanup();
        const targetId = cancelled
          ? null
          : hitTestAvatar(ev.clientX, ev.clientY);

        setActiveDrag(null);
        setDragHoveredFriendId(null);
        chipRotateTarget.set(0);

        if (targetId) {
          assignItemSingle(item.id, targetId);

          let centerX: number | null = null;
          const avatarEl = avatarRefs.current.get(targetId);
          const dockEl = dockRef.current;
          if (avatarEl && dockEl) {
            const avatarRect = avatarEl.getBoundingClientRect();
            const dockRect = dockEl.getBoundingClientRect();
            const rawX = avatarRect.left - dockRect.left + avatarRect.width / 2;
            centerX = Math.max(36, Math.min(Math.max(36, dockRect.width - 36), rawX));
          }

          if (deltaTimerRef.current !== null) {
            window.clearTimeout(deltaTimerRef.current);
          }
          seqRef.current += 1;
          setDropDelta({
            id: seqRef.current,
            friendId: targetId,
            amount: lineTotal,
            centerX,
          });
          deltaTimerRef.current = window.setTimeout(() => {
            setDropDelta(null);
            deltaTimerRef.current = null;
          }, 850);

          const friend = activeFriends.find((f) => f.id === targetId);
          setLiveNotice(
            `Assigned ${item.name} (${formatTaka(lineTotal, {
              alwaysDecimals: false,
            })}) to ${friend?.shortName ?? "friend"}.`
          );
        }
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        dragCleanupRef.current = null;
      };

      dragCleanupRef.current = cleanup;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [
      activeFriends,
      assignItemSingle,
      chipRotateTarget,
      chipX,
      chipY,
      dismissOnboardingHint,
      hitTestAvatar,
    ]
  );

  const handleSelectToggle = useCallback(
    (itemId: string) => {
      dismissOnboardingHint();
      setSelectedItemId((prev) => (prev === itemId ? null : itemId));
    },
    [dismissOnboardingHint]
  );

  const handleToggleQtyTray = useCallback(
    (itemId: string) => {
      dismissOnboardingHint();
      setExpandedQtyItemId((prev) => (prev === itemId ? null : itemId));
    },
    [dismissOnboardingHint]
  );

  const handleSwipeClear = useCallback(
    (item: ReceiptItem) => {
      dismissOnboardingHint();
      clearItemAssignment(item.id);
      if (selectedItemId === item.id) {
        setSelectedItemId(null);
      }
      showUndoToast("Item unassigned");
    },
    [clearItemAssignment, dismissOnboardingHint, selectedItemId, showUndoToast]
  );

  const handleSelectSeatedFriend = useCallback(
    (friendId: string) => {
      dismissOnboardingHint();
      if (!selectedItemId) return;
      toggleFractionalSplit(selectedItemId, friendId);
    },
    [dismissOnboardingHint, selectedItemId, toggleFractionalSplit]
  );

  const handleRemoveFriendWithToast = useCallback(
    (friendId: string, friendName: string) => {
      dismissOnboardingHint();
      removeFriend(friendId);
      showUndoToast(`Removed ${friendName} · items unassigned`);
    },
    [dismissOnboardingHint, removeFriend, showUndoToast]
  );

  const handleToastUndo = () => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    undo();
    setToast(null);
    setLiveNotice("Undid last action.");
  };

  const handleTriggerPaperTear = useCallback(() => {
    if (isTearing) return;
    dismissOnboardingHint();
    setIsDrawerOpen(false);
    setIsTearing(true);
    setLiveNotice("Tearing receipt into individual settlement slips.");
    tearTimerRef.current = window.setTimeout(() => {
      setStage(4);
    }, 520);
  }, [dismissOnboardingHint, isTearing, setStage]);

  const selectedBreakdown = useMemo(
    () =>
      selectedItemId
        ? itemBreakdowns.find((b) => b.item.id === selectedItemId) ?? null
        : null,
    [itemBreakdowns, selectedItemId]
  );

  const selectedItemFriendIds = useMemo(
    () => (selectedBreakdown ? Object.keys(selectedBreakdown.allocations) : []),
    [selectedBreakdown]
  );

  const unassignedProgressRatio =
    receiptGrandTotal > 0
      ? Math.max(0, Math.min(1, unassignedGrandTotal / receiptGrandTotal))
      : 0;

  const assignedFraction = useMemo(() => {
    if (itemBreakdowns.length === 0) return 0;
    const sum = itemBreakdowns.reduce(
      (acc, b) =>
        acc + (b.item.quantity > 0 ? b.assignedUnits / b.item.quantity : 0),
      0
    );
    return sum / itemBreakdowns.length;
  }, [itemBreakdowns]);

  const showSmartRemainder =
    assignedFraction >= 0.5 &&
    unassignedTotal >= 0.005 &&
    activeFriends.length > 0 &&
    !isDrawerOpen &&
    !isTearing;

  const canTearToSettle =
    isFullyAssigned &&
    friendSummaries.some((f) => f.total > 0.005) &&
    !isDrawerOpen;

  return (
    <div
      data-split-canvas="true"
      className="relative flex flex-col flex-1 min-h-0 bg-[#0B0B0D] text-[#F6F5F0] overflow-hidden"
    >
      {/* ZONE 1: Top Status Bar */}
      <header className="shrink-0 z-10 px-3 sm:px-4 pt-1.5 pb-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="block text-[0.625rem] font-semibold uppercase tracking-[0.09em] text-[#9E9EA6]">
              Unassigned Balance
            </span>
            <h1 className="font-mono text-[0.9375rem] font-bold text-[#F6F5F0] tabular-nums leading-tight">
              {isFullyAssigned
                ? "৳0 left · Ready to settle"
                : `${formatTaka(unassignedGrandTotal, {
                  alwaysDecimals: false,
                })} left`}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!canUndo) return;
                dismissOnboardingHint();
                undo();
              }}
              aria-disabled={!canUndo}
              aria-label={`Undo (${undoDepth} steps available)`}
              className={`tactile-target inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full border text-[0.6875rem] font-semibold transition-colors ${canUndo
                ? "border-white/20 bg-[#18181D] text-[#F6F5F0] hover:bg-[#25252C] cursor-pointer"
                : "border-white/10 bg-transparent text-[#6E6E73] cursor-not-allowed"
                }`}
            >
              <Undo2 className="w-3 h-3" aria-hidden="true" />
              <span>Undo</span>
              <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-white/12 font-mono text-[0.625rem] tabular-nums">
                {undoDepth}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                dismissOnboardingHint();
                setIsDrawerOpen((prev) => !prev);
              }}
              aria-expanded={isDrawerOpen}
              aria-controls="splittap-contacts-drawer"
              className={`tactile-target inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full border text-[0.6875rem] font-semibold transition-colors cursor-pointer ${isDrawerOpen
                ? "border-[#F6F5F0] bg-[#F6F5F0] text-[#111113]"
                : "border-white/20 bg-[#18181D] text-[#F6F5F0] hover:bg-[#25252C]"
                }`}
            >
              <Users className="w-3 h-3" aria-hidden="true" />
              <span>Contacts</span>
            </button>

            {/* Compact mobile-only reset trigger */}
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

        {/* Slim Depleting Progress Bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full rounded-full bg-white/[0.12] overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: unassignedProgressRatio }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="h-full w-full origin-left rounded-full bg-[#F6F5F0]"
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
                className={`flex-1 min-h-6 rounded-full font-mono text-[0.625rem] font-medium tabular-nums border ${active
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

      {/* ZONE 2: Center Stage (Scrollable Thermal Receipt + Perforated Tear Overlay) */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden px-2.5 sm:px-3 pb-2 z-10">
        {/* Perforated Paper-Tear Transition Overlay */}
        <AnimatePresence>
          {isTearing ? (
            <motion.div
              key="paper-tear-sequence"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 px-3 pb-2 flex flex-col pointer-events-none"
            >
              <motion.div
                initial={{ y: 0, rotate: 0, opacity: 1 }}
                animate={{ y: -32, rotate: -1.4, opacity: 0 }}
                transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 bg-[#F6F5F0] rounded-t-sm border-b-2 border-dashed border-[#111113]/55 shadow-lg"
              />
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: [0, 1, 0] }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                className="relative h-6 flex items-center justify-center"
              >
                <div className="w-full border-t-2 border-dashed border-[#F6F5F0]" />
                <span className="absolute rounded-full bg-[#F6F5F0] text-[#111113] p-1.5 shadow-md">
                  <Scissors className="w-3.5 h-3.5" />
                </span>
              </motion.div>
              <motion.div
                initial={{ y: 0, rotate: 0, opacity: 1 }}
                animate={{ y: 54, rotate: 1.8, opacity: 0 }}
                transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 bg-[#F6F5F0] rounded-b-sm border-t-2 border-dashed border-[#111113]/55 shadow-lg"
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <motion.div
          initial={animatePrintOnMount ? { y: "100%", opacity: 0.88 } : false}
          animate={
            isTearing
              ? { opacity: 0, scale: 0.96, transition: { duration: 0.16 } }
              : { y: 0, opacity: 1 }
          }
          transition={{
            type: "spring",
            stiffness: 255,
            damping: 27,
            mass: 0.92,
          }}
          className="flex-1 min-h-0 flex flex-col"
        >
          <ReceiptPaper className="flex-1 min-h-0">
            <div
              ref={receiptScrollRef}
              className="flex-1 min-h-0 overflow-y-auto receipt-scroll px-3 sm:px-3.5 py-2.5 flex flex-col"
            >
              {/* Restaurant Title, Date & Compact Receipt Preset Strip */}
              <div className="pb-2.5 border-b border-dashed border-[#E4E2DA] space-y-2 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[0.9375rem] font-bold text-[#111113] tracking-tight truncate">
                      {receipt.venue}
                    </h2>
                    <p className="text-[0.6875rem] text-[#6E6E73]">
                      {receipt.title} · {receipt.dateLabel}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block font-mono text-[0.625rem] text-[#6E6E73] tabular-nums">
                      {receipt.receiptNumber}
                    </span>
                    <span className="font-mono text-[0.875rem] font-bold text-[#111113] tabular-nums">
                      {formatTaka(receiptGrandTotal)}
                    </span>
                  </div>
                </div>

                {/* Preset Receipt Switcher */}
                <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {state.receipts.map((preset) => {
                    const active = preset.id === receipt.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          dismissOnboardingHint();
                          setSelectedItemId(null);
                          setExpandedQtyItemId(null);
                          selectReceipt(preset.id);
                        }}
                        className={`shrink-0 px-2 py-0.5 rounded-full border text-[0.625rem] font-semibold transition-colors cursor-pointer ${active
                          ? "bg-[#111113] text-[#F6F5F0] border-[#111113]"
                          : "bg-[#FAF9F5] text-[#6E6E73] border-[#E4E2DA] hover:text-[#111113]"
                          }`}
                      >
                        {preset.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Itemized Thermal Receipt Lines */}
              <ul role="list" className="flex-1 divide-y divide-[#E4E2DA]">
                {itemBreakdowns.map((bd, idx) => (
                  <ReceiptItemRow
                    key={bd.item.id}
                    index={idx}
                    breakdown={bd}
                    activeFriends={activeFriends}
                    isSelected={selectedItemId === bd.item.id}
                    isQtyExpanded={expandedQtyItemId === bd.item.id}
                    isBeingDragged={activeDrag?.item.id === bd.item.id}
                    isContactDropTarget={hoveredItemId === bd.item.id}
                    showOnboardingHint={showOnboardingHint && !isStageThree}
                    onSelectToggle={handleSelectToggle}
                    onToggleQtyTray={handleToggleQtyTray}
                    onStartDrag={handleStartItemDrag}
                    onSwipeClear={handleSwipeClear}
                    onSplitAllSeated={(id) => {
                      dismissOnboardingHint();
                      splitItemEqually(id);
                    }}
                    onAdjustQuantity={(itemId, friendId, delta) => {
                      dismissOnboardingHint();
                      adjustQuantityDelta(itemId, friendId, delta);
                    }}
                    onUserInteract={dismissOnboardingHint}
                  />
                ))}
              </ul>

              {/* Thermal Receipt Summary & Stage 3 Modifiers */}
              <div className="mt-2 pt-2.5 border-t border-dashed border-[#E4E2DA] space-y-2 shrink-0">
                <dl className="space-y-1 text-[0.75rem]">
                  <div className="flex justify-between text-[#6E6E73]">
                    <dt>Items Subtotal</dt>
                    <dd className="font-mono tabular-nums text-[#111113] font-semibold">
                      {formatTaka(receiptSubtotal)}
                    </dd>
                  </div>

                  {!isStageThree ? (
                    <div className="flex justify-between text-[#6E6E73]">
                      <dt>
                        VAT ({config.vatRate}%) · Service (
                        {config.serviceChargeRate}%)
                        {config.tipRate > 0 ? ` · Tip (${config.tipRate}%)` : ""}
                      </dt>
                      <dd className="font-mono tabular-nums">
                        {formatTaka(vatAmount + serviceChargeAmount + tipAmount)}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <AnimatePresence initial={false}>
                  {isStageThree ? (
                    <motion.div
                      key="receipt-modifiers"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.24, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <ReceiptModifiers onInteract={dismissOnboardingHint} />
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <dl className="space-y-1 text-[0.75rem] pt-1.5 border-t border-[#E4E2DA]">
                  <div className="flex justify-between font-bold text-[#111113] text-[0.875rem]">
                    <dt>Receipt Total</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(receiptGrandTotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-[0.6875rem] text-[#6E6E73]">
                    <dt>Unassigned Items</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(unassignedTotal)}
                    </dd>
                  </div>
                </dl>

                {!isStageThree ? (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        dismissOnboardingHint();
                        setStage(3);
                      }}
                      className="inline-flex items-center gap-1 min-h-7 px-3 rounded-full border border-[#111113]/20 bg-[#FAF9F5] hover:bg-[#ECEAE2] text-[0.6875rem] font-semibold text-[#111113] transition-colors cursor-pointer"
                    >
                      <span>Tax, Tip &amp; Split Mode</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </ReceiptPaper>
        </motion.div>
      </div>

      {/* Conditional "Slide to Tear & Settle" Drag Track (when unassignedTotal === 0) */}
      <AnimatePresence>
        {canTearToSettle ? (
          <TearToSettleBar
            onTearComplete={handleTriggerPaperTear}
            disabled={isTearing}
          />
        ) : null}
      </AnimatePresence>

      {/* Zero-Height Seam Anchor for Smart Remainder Pill, Undo Toast & ContactsDrawer */}
      <div className="relative z-30 h-0 overflow-visible">
        <div className="absolute bottom-1 inset-x-0 flex flex-col gap-1.5 overflow-visible pointer-events-none">
          <AnimatePresence>
            {showSmartRemainder ? (
              <motion.div
                key="smart-remainder-pill"
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                className="flex justify-center px-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    dismissOnboardingHint();
                    const amtLabel = formatTaka(unassignedTotal, {
                      alwaysDecimals: false,
                    });
                    splitRemainingEvenly();
                    showUndoToast(
                      `Split remaining ${amtLabel} evenly across ${activeFriends.length} friends`
                    );
                  }}
                  className="pointer-events-auto inline-flex items-center gap-1.5 min-h-8 px-3 sm:px-3.5 py-1.5 rounded-full border border-white/25 bg-[#111114]/96 text-[#F6F5F0] text-[0.6875rem] sm:text-[0.75rem] font-semibold text-center leading-snug max-w-full shadow-[0_12px_28px_rgba(0,0,0,0.68)] backdrop-blur-md hover:bg-[#1D1D24] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    Split remaining{" "}
                    {formatTaka(unassignedTotal, { alwaysDecimals: false })} evenly
                    across {activeFriends.length}{" "}
                    {activeFriends.length === 1 ? "friend" : "friends"}?
                  </span>
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <AnimatePresence>
            {toast ? (
              <motion.div
                key={toast.id}
                role="status"
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto mx-3 z-40 flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-[#141418]/95 px-3 py-2 text-[#F6F5F0] shadow-[0_12px_28px_rgba(0,0,0,0.6)] backdrop-blur-md"
              >
                <span className="text-[0.75rem] font-medium truncate">
                  {toast.message}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToastUndo}
                    className="inline-flex items-center gap-1 min-h-7 px-2.5 rounded-full bg-[#F6F5F0] text-[#111113] text-[0.6875rem] font-bold hover:bg-[#E4E2DA] transition-colors cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    aria-label="Dismiss notification"
                    className="p-1 text-[#9E9EA6] hover:text-[#F6F5F0] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="pointer-events-auto overflow-visible">
            <ContactsDrawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              dockRef={dockRef}
              onDockDropHoverChange={setIsDockDropActive}
              onItemDropHoverChange={setHoveredItemId}
              onContactSeatedNotice={(msg) => setLiveNotice(msg)}
            />
          </div>
        </div>
      </div>

      {/* ZONE 3: Bottom Thumb Dock */}
      <FriendDock
        dockRef={dockRef}
        dropSlotRef={dropSlotRef}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={() => {
          dismissOnboardingHint();
          setIsDrawerOpen((prev) => !prev);
        }}
        isDockDropActive={isDockDropActive}
        dragHoveredFriendId={dragHoveredFriendId}
        selectedItemFriendIds={selectedItemFriendIds}
        isSplitMode={selectedItemId !== null}
        dropDelta={dropDelta}
        registerAvatarRef={registerAvatarRef}
        onRemoveFriendWithToast={handleRemoveFriendWithToast}
        onSelectSeatedFriend={handleSelectSeatedFriend}
      />

      {/* Floating Physical Paper Chip Drag Overlay (Velocity Tilt 3°–6°) */}
      <AnimatePresence>
        {activeDrag ? (
          <motion.div
            key={`drag-chip-${activeDrag.item.id}`}
            aria-hidden="true"
            style={{
              x: chipX,
              y: chipY,
            }}
            className="pointer-events-none fixed top-0 left-0 z-[100]"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0.85 }}
              animate={{ scale: 1.04, opacity: 1 }}
              exit={{ scale: 0.86, opacity: 0, transition: { duration: 0.12 } }}
              style={{ rotate: chipRotate }}
              className="-translate-x-1/2 -translate-y-[115%] origin-center"
            >
              <div className="rounded-xl border border-[#111113]/25 bg-[#F6F5F0] px-3 py-2 text-[#111113] shadow-[0_20px_42px_-6px_rgba(0,0,0,0.72)] min-w-[180px] max-w-[260px]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[0.75rem] font-bold text-[#6E6E73] tabular-nums shrink-0">
                      {activeDrag.item.quantity}×
                    </span>
                    <span className="text-[0.8125rem] font-bold truncate">
                      {activeDrag.item.name}
                    </span>
                  </div>
                  <span className="font-mono text-[0.8125rem] font-bold tabular-nums shrink-0">
                    {formatTaka(activeDrag.lineTotal, { alwaysDecimals: false })}
                  </span>
                </div>
                <p className="mt-0.5 text-[0.625rem] font-medium text-[#6E6E73]">
                  {dragHoveredFriendId
                    ? `Drop to assign to ${activeFriends.find((f) => f.id === dragHoveredFriendId)
                      ?.shortName ?? "friend"
                    }`
                    : "Drop on friend avatar below"}
                </p>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Polite Screen-Reader Live Region */}
      <p role="status" aria-live="polite" className="sr-only">
        {liveNotice}
      </p>
    </div>
  );
}
