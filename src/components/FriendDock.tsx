"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useAnimationControls,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "framer-motion";
import { Check, Plus, UserPlus, X } from "lucide-react";
import { PINNED_FRIEND_IDS } from "@/data/presets";
import {
  formatTaka,
  getAvatarContrastInk,
  useSplitStore,
} from "@/store/useSplitStore";
import type { FriendSplitSummary } from "@/types/split";

const PINNED_FRIEND_ID_SET = new Set(PINNED_FRIEND_IDS);

const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const LONG_PRESS_MS = 480;

export interface DropDeltaEffect {
  id: number;
  friendId: string;
  amount: number;
  centerX: number | null;
}

function AnimatedSubtotal({ value }: { value: number }) {
  const prefersReducedMotion = useReducedMotion();
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState<number>(value);

  useMotionValueEvent(motionVal, "change", (latest) => {
    setDisplay(latest);
  });

  useEffect(() => {
    if (prefersReducedMotion) {
      motionVal.set(value);
      return;
    }
    const controls = animate(motionVal, value, {
      duration: 0.36,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [value, prefersReducedMotion, motionVal]);

  const activeValue = prefersReducedMotion ? value : display;
  const targetIsWhole = Math.abs(value - Math.round(value)) < 0.005;
  const shownValue = targetIsWhole ? Math.round(activeValue) : activeValue;

  return (
    <span
      className={`font-mono text-[0.6875rem] font-medium tabular-nums leading-tight ${
        value > 0.005 ? "text-[#F6F5F0]" : "text-[#9E9EA6]"
      }`}
    >
      {formatTaka(shownValue, { alwaysDecimals: !targetIsWhole })}
    </span>
  );
}

function DockFriendAvatar({
  summaryItem,
  receiptGrandTotal,
  isDragTarget,
  isSplitSelected,
  isSplitMode,
  dropDeltaId,
  registerRef,
  onRemove,
  onSelect,
}: {
  summaryItem: FriendSplitSummary;
  receiptGrandTotal: number;
  isDragTarget: boolean;
  isSplitSelected: boolean;
  isSplitMode: boolean;
  dropDeltaId: number | null;
  registerRef: (friendId: string, el: HTMLElement | null) => void;
  onRemove: (friendId: string, name: string) => void;
  onSelect?: (friendId: string) => void;
}) {
  const { contact, total } = summaryItem;
  const isPinned = Boolean(contact.isPinned) || PINNED_FRIEND_ID_SET.has(contact.id);
  const ink = getAvatarContrastInk(contact.color);
  const ratio =
    receiptGrandTotal > 0 ? Math.min(1, Math.max(0, total / receiptGrandTotal)) : 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

  const pressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef<boolean>(false);
  const [isPressing, setIsPressing] = useState(false);
  const bounceControls = useAnimationControls();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!dropDeltaId || prefersReducedMotion) return;
    void bounceControls.start({
      scale: [1.24, 0.92, 1.06, 1],
      transition: { duration: 0.42, times: [0, 0.35, 0.7, 1], ease: "easeOut" },
    });
  }, [dropDeltaId, bounceControls, prefersReducedMotion]);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    setIsPressing(false);
  };

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    longPressedRef.current = false;
    setIsPressing(true);
    if (isPinned) return;
    pressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setIsPressing(false);
      onRemove(contact.id, contact.shortName);
    }, LONG_PRESS_MS);
  };

  const handleClick = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    onSelect?.(contact.id);
  };

  const targetScale = isPressing
    ? 0.9
    : isDragTarget
      ? 1.18
      : isSplitSelected
        ? 1.07
        : 1;

  return (
    <motion.div
      layout
      initial={{ scale: 0.55, opacity: 0, y: 12 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.55, opacity: 0, y: 10 }}
      transition={{ type: "spring", stiffness: 440, damping: 24 }}
      className="relative flex flex-col items-center shrink-0 w-[58px] min-[360px]:w-[64px]"
    >
      <div
        ref={(el) => registerRef(contact.id, el)}
        className="relative flex items-center justify-center w-[54px] h-[54px]"
      >
        {/* Subtle Magnetic Preview Ring when Drag-Hovered */}
        <AnimatePresence>
          {isDragTarget ? (
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1.18 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 400, damping: 24 }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed"
              style={{ borderColor: contact.color }}
            />
          ) : null}
        </AnimatePresence>

        {/* Proportional Share SVG Ring */}
        <svg
          aria-hidden="true"
          viewBox="0 0 54 54"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <circle
            cx="27"
            cy="27"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.13)"
            strokeWidth="2.5"
          />
          <motion.circle
            cx="27"
            cy="27"
            r={RING_RADIUS}
            fill="none"
            stroke={contact.color}
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            initial={false}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            transform="rotate(-90 27 27)"
          />
        </svg>

        {/* 48px Tactile Avatar Core (nested motion wrapper separates bounce keyframes from hover scale) */}
        <motion.div
          animate={bounceControls}
          className="relative flex items-center justify-center"
        >
          <motion.button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerUp={clearPressTimer}
            onPointerCancel={clearPressTimer}
            onPointerLeave={clearPressTimer}
            onClick={handleClick}
            onContextMenu={(e) => e.preventDefault()}
            animate={{ scale: targetScale }}
            transition={{ type: "spring", stiffness: 460, damping: 22 }}
            aria-pressed={isSplitMode ? isSplitSelected : undefined}
            aria-label={
              isSplitMode
                ? `Toggle ${contact.shortName} on selected item (${isSplitSelected ? "included" : "not included"})`
                : isPinned
                  ? `${contact.name}${contact.isSelf ? ", Website Owner" : ""}, current share ${formatTaka(total)}. Always seated on every meal.`
                  : `${contact.name}, current share ${formatTaka(total)}. Hold to remove.`
            }
            className="touch-no-callout relative w-12 h-12 rounded-full flex items-center justify-center font-sans text-[0.8125rem] font-bold border-2 cursor-pointer select-none transition-shadow"
            style={{
              backgroundColor: contact.color,
              color: ink,
              borderColor: isSplitSelected ? "#F6F5F0" : "#111114",
              boxShadow: isDragTarget
                ? `0 0 22px 4px ${contact.color}85, 0 6px 14px rgba(0,0,0,0.55)`
                : isSplitSelected
                  ? `0 0 0 2px #F6F5F0, 0 4px 14px rgba(0,0,0,0.5)`
                  : "0 4px 12px rgba(0,0,0,0.45)",
            }}
          >
            <span>{contact.initials}</span>

            {isSplitMode && isSplitSelected ? (
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#F6F5F0] text-[#111113] flex items-center justify-center shadow"
              >
                <Check className="w-2.5 h-2.5" strokeWidth={3} />
              </span>
            ) : null}
          </motion.button>
        </motion.div>

        {/* Small Accessible Remove (×) Badge (hidden for always-seated Rafi & Oishee) */}
        {!isDragTarget && !isPinned ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(contact.id, contact.shortName);
            }}
            aria-label={`Remove ${contact.shortName} from split`}
            className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#1C1C22] border border-white/25 text-[#F6F5F0] hover:bg-[#F6F5F0] hover:text-[#111113] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
          >
            <X className="w-2.5 h-2.5" strokeWidth={2.5} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <span className="mt-1 text-[0.6875rem] font-semibold text-[#F6F5F0] leading-tight truncate max-w-[56px] min-[360px]:max-w-[62px]">
        {contact.shortName}
      </span>
      <AnimatedSubtotal value={total} />
    </motion.div>
  );
}

export interface FriendDockProps {
  dockRef: React.RefObject<HTMLDivElement | null>;
  dropSlotRef: React.RefObject<HTMLButtonElement | null>;
  isDrawerOpen: boolean;
  onToggleDrawer: () => void;
  isDockDropActive: boolean;
  dragHoveredFriendId?: string | null;
  selectedItemFriendIds?: string[];
  isSplitMode?: boolean;
  dropDelta?: DropDeltaEffect | null;
  registerAvatarRef?: (friendId: string, el: HTMLElement | null) => void;
  onRemoveFriendWithToast: (friendId: string, friendName: string) => void;
  onSelectSeatedFriend?: (friendId: string) => void;
}

export function FriendDock({
  dockRef,
  dropSlotRef,
  isDrawerOpen,
  onToggleDrawer,
  isDockDropActive,
  dragHoveredFriendId = null,
  selectedItemFriendIds = [],
  isSplitMode = false,
  dropDelta = null,
  registerAvatarRef,
  onRemoveFriendWithToast,
  onSelectSeatedFriend,
}: FriendDockProps) {
  const { summary } = useSplitStore();
  const { friendSummaries, receiptGrandTotal } = summary;
  const selectedSet = new Set(selectedItemFriendIds);

  return (
    <section
      ref={dockRef}
      aria-label="Seated friends dock"
      className={`relative z-20 shrink-0 border-t px-3 pt-2 pb-3 transition-colors overflow-visible ${
        isDockDropActive
          ? "border-[#F6F5F0]/55 bg-[#18181E]"
          : isSplitMode
            ? "border-[#F6F5F0]/30 bg-[#141419]/98 backdrop-blur-md"
            : "border-white/[0.1] bg-[#111114]/95 backdrop-blur-md"
      }`}
    >
      {/* Floating +৳ Delta Pill Layer outside the scroll box so it never clips */}
      <AnimatePresence>
        {dropDelta && dropDelta.centerX !== null ? (
          <motion.span
            key={dropDelta.id}
            aria-hidden="true"
            initial={{ opacity: 0, y: 2, scale: 0.82 }}
            animate={{ opacity: [0, 1, 1, 0], y: -28, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.78, ease: "easeOut" }}
            style={{ left: dropDelta.centerX }}
            className="pointer-events-none absolute -top-3 z-40 -translate-x-1/2 rounded-full border border-white/25 bg-[#111113] px-2 py-0.5 font-mono text-[0.6875rem] font-bold text-[#F6F5F0] shadow-[0_6px_16px_rgba(0,0,0,0.65)] tabular-nums whitespace-nowrap"
          >
            +{formatTaka(dropDelta.amount, { alwaysDecimals: false })}
          </motion.span>
        ) : null}
      </AnimatePresence>

      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 flex items-start gap-2 overflow-x-auto pt-1.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <AnimatePresence initial={false}>
            {friendSummaries.map((fs) => (
              <DockFriendAvatar
                key={fs.contact.id}
                summaryItem={fs}
                receiptGrandTotal={receiptGrandTotal}
                isDragTarget={dragHoveredFriendId === fs.contact.id}
                isSplitSelected={selectedSet.has(fs.contact.id)}
                isSplitMode={isSplitMode}
                dropDeltaId={
                  dropDelta?.friendId === fs.contact.id ? dropDelta.id : null
                }
                registerRef={(fid, el) => registerAvatarRef?.(fid, el)}
                onRemove={onRemoveFriendWithToast}
                onSelect={onSelectSeatedFriend}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Dashed + Contacts / Magnetic Drop Slot pinned at right end */}
        <div className="flex flex-col items-center shrink-0 w-[64px] min-[360px]:w-[70px] pl-1 min-[360px]:pl-1.5 pt-1.5 border-l border-white/[0.08]">
          <div className="flex items-center justify-center w-[54px] h-[54px]">
            <motion.button
              ref={dropSlotRef}
              type="button"
              onClick={onToggleDrawer}
              aria-expanded={isDrawerOpen}
              aria-controls="splittap-contacts-drawer"
              aria-label={
                isDrawerOpen
                  ? "Close contacts drawer"
                  : "Open contacts drawer to add friends"
              }
              animate={{
                scale: isDockDropActive ? 1.12 : 1,
              }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", stiffness: 440, damping: 24 }}
              className={`w-12 h-12 rounded-full border-2 border-dashed flex items-center justify-center transition-colors cursor-pointer ${
                isDockDropActive
                  ? "border-[#F6F5F0] bg-[#F6F5F0]/20 text-[#F6F5F0] shadow-[0_0_24px_rgba(246,245,240,0.35)]"
                  : isDrawerOpen
                    ? "border-[#F6F5F0]/80 bg-white/[0.12] text-[#F6F5F0]"
                    : "border-white/30 bg-white/[0.04] text-[#E4E2DA] hover:border-white/60 hover:bg-white/[0.08]"
              }`}
            >
              {isDockDropActive ? (
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Plus
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isDrawerOpen ? "rotate-45" : ""
                  }`}
                  aria-hidden="true"
                />
              )}
            </motion.button>
          </div>

          <span
            className={`mt-1 text-[0.6875rem] font-semibold leading-tight text-center whitespace-nowrap transition-colors ${
              isDockDropActive ? "text-[#F6F5F0]" : "text-[#B5B5BD]"
            }`}
          >
            {isDockDropActive ? "Drop to join" : isDrawerOpen ? "Close" : "+ Contacts"}
          </span>
          <span className="font-mono text-[0.625rem] text-[#6E6E73] tabular-nums leading-tight">
            {summary.availableContacts.length} left
          </span>
        </div>
      </div>
    </section>
  );
}
