"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Split,
  Trash2,
  Undo2,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { ContactsDrawer } from "@/components/ContactsDrawer";
import { FriendDock } from "@/components/FriendDock";
import { ReceiptPaper } from "@/components/ReceiptPaper";
import {
  formatTaka,
  getAvatarContrastInk,
  roundCurrency,
  useSplitStore,
} from "@/store/useSplitStore";
import type { FeeSplitMode, ShowcaseStage } from "@/types/split";

const STAGE_TITLES: Record<ShowcaseStage, string> = {
  1: "Stage 1 · Receipt & Table",
  2: "Stage 2 · Split Items",
  3: "Stage 3 · Tax, Service & Tip",
  4: "Stage 4 · Settle & Handles",
};

interface UndoToastState {
  id: number;
  message: string;
}

export function StoreDebugView({
  animatePrintOnMount = false,
}: {
  animatePrintOnMount?: boolean;
}) {
  const {
    state,
    summary,
    canUndo,
    canRedo,
    undoDepth,
    redoDepth,
    selectReceipt,
    addFriend,
    removeFriend,
    toggleFractionalSplit,
    adjustQuantityDelta,
    splitItemEqually,
    clearItemAssignment,
    setVatRate,
    setServiceChargeRate,
    setTipRate,
    setFeeSplitMode,
    undo,
    redo,
    setStage,
    resetDemo,
  } = useSplitStore();

  const dockRef = useRef<HTMLDivElement>(null);
  const dropSlotRef = useRef<HTMLButtonElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef<number>(0);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDockDropActive, setIsDockDropActive] = useState(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);
  const [liveNotice, setLiveNotice] = useState<string>("");

  const isStageTwo = state.activeStage === 2;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastSeqRef.current += 1;
    setUndoToast({ id: toastSeqRef.current, message });
    setLiveNotice(message);
    toastTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const handleRemoveFriendWithToast = (friendId: string, friendName: string) => {
    removeFriend(friendId);
    showToast(`Removed ${friendName} · items returned to unassigned`);
  };

  const handleToastUndo = () => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    undo();
    setUndoToast(null);
    setLiveNotice("Action undone.");
  };

  const {
    receipt,
    config,
    activeFriends,
    availableContacts,
    itemBreakdowns,
    friendSummaries,
    receiptSubtotal,
    unassignedTotal,
    vatAmount,
    serviceChargeAmount,
    tipAmount,
    receiptGrandTotal,
    unassignedGrandTotal,
  } = summary;

  const friendsSum = friendSummaries.reduce((acc, f) => acc + f.total, 0);
  const reconciliationDiff = Math.abs(
    friendsSum + unassignedGrandTotal - receiptGrandTotal
  );
  const isReconciled = reconciliationDiff < 0.005;

  return (
    <div
      className={`relative flex flex-col flex-1 min-h-0 pt-1.5 gap-2 overflow-hidden ${isStageTwo ? "pb-0" : "pb-2.5"
        }`}
    >
      {/* Monochrome App Header */}
      <div className="flex items-center justify-between gap-2 px-4 shrink-0 z-10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[1.0625rem] font-bold tracking-tight text-[#F6F5F0]">
              SplitTap
            </h1>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[0.625rem] font-medium uppercase tracking-wider text-[#C8C8CE] tabular-nums">
              Debug · S{state.activeStage}
            </span>
          </div>
          <p className="text-[0.6875rem] text-[#9E9EA6] truncate">
            {STAGE_TITLES[state.activeStage]}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (canUndo) undo();
            }}
            aria-disabled={!canUndo}
            aria-label={`Undo last action (${undoDepth} available)`}
            className={`tactile-target inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full border text-[0.6875rem] font-medium transition-colors ${canUndo
              ? "border-white/20 bg-[#1A1A1F] text-[#F6F5F0] hover:bg-[#26262D] cursor-pointer"
              : "border-white/10 bg-transparent text-[#6E6E73] cursor-not-allowed"
              }`}
          >
            <Undo2 className="w-3 h-3" aria-hidden="true" />
            <span className="font-mono tabular-nums">{undoDepth}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (canRedo) redo();
            }}
            aria-disabled={!canRedo}
            aria-label={`Redo action (${redoDepth} available)`}
            className={`tactile-target inline-flex items-center justify-center min-h-8 min-w-8 rounded-full border text-[0.6875rem] transition-colors ${canRedo
              ? "border-white/20 bg-[#1A1A1F] text-[#F6F5F0] hover:bg-[#26262D] cursor-pointer"
              : "border-white/10 bg-transparent text-[#6E6E73] cursor-not-allowed"
              }`}
          >
            <Redo2 className="w-3 h-3" aria-hidden="true" />
          </button>

          {/* Compact mobile-only reset button (desktop uses external toolbar) */}
          <button
            type="button"
            onClick={resetDemo}
            aria-label="Reset Demo"
            className="md:hidden tactile-target inline-flex items-center justify-center min-h-8 min-w-8 rounded-full border border-white/20 bg-[#1A1A1F] text-[#F6F5F0] hover:bg-[#26262D] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact mobile-only stage bar (desktop uses external toolbar) */}
      <div
        role="group"
        aria-label="Mobile stage switcher"
        className="flex md:hidden items-center justify-between gap-1 px-4 shrink-0 z-10"
      >
        {([1, 2, 3, 4] as ShowcaseStage[]).map((stage) => {
          const active = state.activeStage === stage;
          return (
            <button
              key={stage}
              type="button"
              aria-pressed={active}
              onClick={() => setStage(stage)}
              className={`flex-1 min-h-7 rounded-full font-mono text-[0.6875rem] font-medium tabular-nums border transition-colors ${active
                ? "bg-[#F6F5F0] text-[#111113] border-[#F6F5F0]"
                : "bg-[#151519] text-[#B5B5BD] border-white/15"
                }`}
            >
              Stage {stage}
            </button>
          );
        })}
      </div>

      {/* Thermal Receipt Paper Surface (slides up like a register printout on mount) */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-3 z-10">
        <motion.div
          initial={animatePrintOnMount ? { y: "100%", opacity: 0.88 } : false}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            type: "spring",
            stiffness: 255,
            damping: 27,
            mass: 0.92,
          }}
          className="flex-1 min-h-0 flex flex-col"
        >
          <ReceiptPaper className="flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto receipt-scroll px-4 py-3 space-y-3.5">
              {/* Preset Receipt Switcher */}
              <section aria-labelledby="receipt-presets-heading">
                <div className="flex items-center justify-between mb-1.5">
                  <h2
                    id="receipt-presets-heading"
                    className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#6E6E73]"
                  >
                    Preset Receipts
                  </h2>
                  <span className="font-mono text-[0.6875rem] text-[#6E6E73] tabular-nums">
                    {receipt.receiptNumber}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {state.receipts.map((preset) => {
                    const selected = preset.id === receipt.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectReceipt(preset.id)}
                        className={`min-h-8 px-2 py-1.5 rounded-md border text-[0.6875rem] font-semibold leading-tight text-left transition-colors cursor-pointer ${selected
                          ? "bg-[#111113] text-[#F6F5F0] border-[#111113]"
                          : "bg-transparent text-[#111113] border-[#E4E2DA] hover:bg-[#ECEAE2]"
                          }`}
                      >
                        <span className="block truncate">{preset.title}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 pb-2 border-b border-dashed border-[#E4E2DA] flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[0.875rem] font-bold text-[#111113] truncate">
                      {receipt.venue}
                    </p>
                    <p className="text-[0.6875rem] text-[#6E6E73]">
                      {receipt.dateLabel} · {receipt.items.length} items
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[0.625rem] uppercase tracking-wider text-[#6E6E73]">
                      Total
                    </span>
                    <span className="font-mono text-[0.9375rem] font-semibold text-[#111113] tabular-nums">
                      {formatTaka(receiptGrandTotal)}
                    </span>
                  </div>
                </div>
              </section>

              {/* Receipt Line Items + Split Debug Controls */}
              <section aria-labelledby="receipt-items-heading">
                <div className="flex items-center justify-between mb-1.5">
                  <h2
                    id="receipt-items-heading"
                    className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#6E6E73]"
                  >
                    Items &amp; Splits (Debug)
                  </h2>
                  <span className="font-mono text-[0.6875rem] text-[#6E6E73] tabular-nums">
                    Unassigned: {formatTaka(unassignedTotal)}
                  </span>
                </div>

                <ul className="divide-y divide-[#E4E2DA]">
                  {itemBreakdowns.map((bd) => {
                    const { item, lineTotal, allocations, unassignedUnits } = bd;
                    const isMultiQty = item.quantity > 1;
                    const isDropTarget = hoveredItemId === item.id;

                    return (
                      <li
                        key={item.id}
                        data-receipt-item-id={item.id}
                        className={`py-2 first:pt-0.5 space-y-1.5 rounded-lg transition-all ${isDropTarget
                          ? "bg-[#ECEAE2] px-2 -mx-2 ring-2 ring-[#111113]"
                          : ""
                          }`}
                      >
                        {isDropTarget ? (
                          <div className="flex items-center justify-between text-[0.625rem] font-bold uppercase tracking-wider text-[#111113]">
                            <span>Drop to seat &amp; assign item</span>
                          </div>
                        ) : null}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-mono text-[0.75rem] font-semibold text-[#111113] tabular-nums shrink-0">
                                {item.quantity}×
                              </span>
                              <span className="text-[0.8125rem] font-semibold text-[#111113] truncate">
                                {item.name}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {isMultiQty ? (
                                <span className="font-mono text-[0.6875rem] text-[#6E6E73] tabular-nums">
                                  @{formatTaka(item.unitPrice, { alwaysDecimals: false })} ea ·{" "}
                                  {roundCurrency(unassignedUnits)}/{item.quantity} left
                                </span>
                              ) : null}
                              {Object.keys(allocations).length === 0 ? (
                                <span className="text-[0.6875rem] text-[#6E6E73]">
                                  Unassigned
                                </span>
                              ) : (
                                activeFriends
                                  .filter((f) => f.id in allocations)
                                  .map((f) => {
                                    const alloc = allocations[f.id];
                                    return (
                                      <span
                                        key={f.id}
                                        className="inline-flex items-center gap-1 rounded-full border border-[#E4E2DA] bg-[#FAF9F5] px-1.5 py-0.5 text-[0.625rem] font-medium text-[#111113]"
                                      >
                                        <span
                                          aria-hidden="true"
                                          className="w-2 h-2 rounded-full shrink-0"
                                          style={{ backgroundColor: f.color }}
                                        />
                                        <span>{f.shortName}</span>
                                        <span className="font-mono text-[#6E6E73] tabular-nums">
                                          {alloc.shareLabel}
                                        </span>
                                      </span>
                                    );
                                  })
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-mono text-[0.8125rem] font-semibold text-[#111113] tabular-nums">
                              {formatTaka(lineTotal)}
                            </span>
                          </div>
                        </div>

                        {/* Tactile Debug Action Chips for verifying fractional + quantity splits */}
                        <div className="flex flex-wrap items-center gap-1">
                          {activeFriends.map((friend) => {
                            const alloc = allocations[friend.id];
                            const isAssigned = Boolean(alloc);
                            const qtyUnits =
                              bd.mode === "quantity" ? alloc?.units ?? 0 : 0;

                            if (isMultiQty) {
                              return (
                                <div
                                  key={friend.id}
                                  className="inline-flex items-center rounded-md border border-[#E4E2DA] bg-[#FAF9F5] overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustQuantityDelta(item.id, friend.id, -1)
                                    }
                                    aria-label={`Remove 1 ${item.name} from ${friend.shortName}`}
                                    className="px-1.5 py-1 text-[#6E6E73] hover:text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                  >
                                    <Minus className="w-2.5 h-2.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleFractionalSplit(item.id, friend.id)
                                    }
                                    aria-label={`Split ${item.name} with ${friend.shortName}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[0.625rem] font-semibold text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="w-2 h-2 rounded-full"
                                      style={{ backgroundColor: friend.color }}
                                    />
                                    <span>{friend.initials}</span>
                                    {qtyUnits > 0 ? (
                                      <span className="font-mono tabular-nums">
                                        {qtyUnits}
                                      </span>
                                    ) : null}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustQuantityDelta(item.id, friend.id, 1)
                                    }
                                    aria-label={`Assign +1 ${item.name} to ${friend.shortName}`}
                                    className="px-1.5 py-1 text-[#6E6E73] hover:text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                  >
                                    <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                                  </button>
                                </div>
                              );
                            }

                            return (
                              <button
                                key={friend.id}
                                type="button"
                                aria-pressed={isAssigned}
                                onClick={() =>
                                  toggleFractionalSplit(item.id, friend.id)
                                }
                                className={`inline-flex items-center gap-1 min-h-6 px-2 py-0.5 rounded-full border text-[0.625rem] font-semibold transition-colors cursor-pointer ${isAssigned
                                  ? "bg-[#111113] text-[#F6F5F0] border-[#111113]"
                                  : "bg-[#FAF9F5] text-[#111113] border-[#E4E2DA] hover:bg-[#ECEAE2]"
                                  }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: friend.color }}
                                />
                                <span>{friend.initials}</span>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => splitItemEqually(item.id)}
                            title="Split equally across seated friends"
                            className="inline-flex items-center gap-1 min-h-6 px-2 py-0.5 rounded-full border border-[#E4E2DA] bg-transparent text-[0.625rem] font-medium text-[#6E6E73] hover:text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                          >
                            <Split className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>All</span>
                          </button>

                          {bd.mode !== "unassigned" ? (
                            <button
                              type="button"
                              onClick={() => clearItemAssignment(item.id)}
                              aria-label={`Clear assignment for ${item.name}`}
                              className="inline-flex items-center justify-center min-h-6 min-w-6 px-1.5 rounded-full border border-[#E4E2DA] text-[#6E6E73] hover:text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                            >
                              <Trash2 className="w-2.5 h-2.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Tax, Service Charge, Tip & Fee Mode */}
              <section
                aria-labelledby="fees-heading"
                className="pt-2.5 border-t border-dashed border-[#E4E2DA] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="fees-heading"
                    className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#6E6E73]"
                  >
                    Tax, Service &amp; Tip
                  </h2>
                  <div
                    role="group"
                    aria-label="Fee distribution mode"
                    className="inline-flex rounded-full border border-[#E4E2DA] p-0.5 bg-[#FAF9F5]"
                  >
                    {(["proportional", "equal"] as FeeSplitMode[]).map((mode) => {
                      const active = config.feeSplitMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFeeSplitMode(mode)}
                          className={`px-2 py-0.5 rounded-full text-[0.625rem] font-semibold capitalize transition-colors cursor-pointer ${active
                            ? "bg-[#111113] text-[#F6F5F0]"
                            : "text-[#6E6E73] hover:text-[#111113]"
                            }`}
                        >
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <FeeStepper
                    label="VAT"
                    value={config.vatRate}
                    onChange={setVatRate}
                  />
                  <FeeStepper
                    label="Service"
                    value={config.serviceChargeRate}
                    onChange={setServiceChargeRate}
                  />
                  <FeeStepper
                    label="Tip"
                    value={config.tipRate}
                    onChange={setTipRate}
                  />
                </div>

                <dl className="space-y-1 pt-1 text-[0.75rem]">
                  <div className="flex justify-between text-[#6E6E73]">
                    <dt>Items Subtotal</dt>
                    <dd className="font-mono tabular-nums text-[#111113]">
                      {formatTaka(receiptSubtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#6E6E73]">
                    <dt>VAT ({config.vatRate}%)</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(vatAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#6E6E73]">
                    <dt>Service ({config.serviceChargeRate}%)</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(serviceChargeAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#6E6E73]">
                    <dt>Tip ({config.tipRate}%)</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(tipAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#E4E2DA] font-bold text-[#111113] text-[0.875rem]">
                    <dt>Grand Total</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(receiptGrandTotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[0.6875rem] text-[#6E6E73]">
                    <dt>Unassigned Items / With Fees</dt>
                    <dd className="font-mono tabular-nums">
                      {formatTaka(unassignedTotal)} /{" "}
                      {formatTaka(unassignedGrandTotal)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Seated Dock & Contacts Directory Debug Sections (shown on Stages 3-4; Stage 2 uses interactive Dock + Drawer) */}
              {!isStageTwo ? (
                <>
                  <section
                    aria-labelledby="seated-friends-heading"
                    className="pt-2.5 border-t border-dashed border-[#E4E2DA] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <h2
                        id="seated-friends-heading"
                        className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#6E6E73]"
                      >
                        Seated Dock ({activeFriends.length})
                      </h2>
                      <span className="text-[0.625rem] text-[#6E6E73]">
                        Mode: {config.feeSplitMode}
                      </span>
                    </div>

                    {activeFriends.length === 0 ? (
                      <p className="text-[0.75rem] text-[#6E6E73] italic py-1">
                        No friends seated. Add contacts below to assign items.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {friendSummaries.map((fs) => {
                          const ink = getAvatarContrastInk(fs.contact.color);
                          return (
                            <li
                              key={fs.contact.id}
                              className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F5] px-2.5 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-7 h-7 rounded-full flex items-center justify-center font-sans text-[0.6875rem] font-bold shrink-0"
                                    style={{
                                      backgroundColor: fs.contact.color,
                                      color: ink,
                                    }}
                                  >
                                    {fs.contact.initials}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[0.8125rem] font-semibold text-[#111113] truncate">
                                      {fs.contact.name}
                                    </p>
                                    <p className="font-mono text-[0.625rem] text-[#6E6E73] truncate tabular-nums">
                                      {fs.contact.paymentHandle}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="text-right">
                                    <span className="block font-mono text-[0.875rem] font-bold text-[#111113] tabular-nums">
                                      {formatTaka(fs.total)}
                                    </span>
                                    <span className="block font-mono text-[0.625rem] text-[#6E6E73] tabular-nums">
                                      {formatTaka(fs.itemSubtotal, {
                                        alwaysDecimals: false,
                                      })}{" "}
                                      +{" "}
                                      {formatTaka(fs.vat + fs.serviceCharge + fs.tip, {
                                        alwaysDecimals: false,
                                      })}{" "}
                                      fees
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveFriendWithToast(
                                        fs.contact.id,
                                        fs.contact.shortName
                                      )
                                    }
                                    aria-label={`Remove ${fs.contact.name} from dock`}
                                    className="p-1.5 rounded-md border border-[#E4E2DA] text-[#6E6E73] hover:text-[#111113] hover:bg-[#ECEAE2] cursor-pointer"
                                  >
                                    <UserMinus
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  <section
                    aria-labelledby="contacts-directory-heading"
                    className="pt-2.5 border-t border-dashed border-[#E4E2DA] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <h2
                        id="contacts-directory-heading"
                        className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#6E6E73]"
                      >
                        Contacts Directory ({availableContacts.length} available)
                      </h2>
                    </div>

                    {availableContacts.length === 0 ? (
                      <p className="text-[0.75rem] text-[#6E6E73]">
                        All {state.present.contacts.length} contacts are seated at the table.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {availableContacts.map((contact) => {
                          const ink = getAvatarContrastInk(contact.color);
                          return (
                            <button
                              key={contact.id}
                              type="button"
                              onClick={() => addFriend(contact.id)}
                              className="inline-flex items-center gap-1.5 min-h-8 pl-1.5 pr-2.5 py-1 rounded-full border border-[#E4E2DA] bg-[#FAF9F5] hover:bg-[#ECEAE2] text-[0.75rem] font-medium text-[#111113] transition-colors cursor-pointer"
                            >
                              <span
                                className="w-5 h-5 rounded-full flex items-center justify-center text-[0.5625rem] font-bold shrink-0"
                                style={{
                                  backgroundColor: contact.color,
                                  color: ink,
                                }}
                              >
                                {contact.initials}
                              </span>
                              <span>{contact.name}</span>
                              <UserPlus
                                className="w-3 h-3 text-[#6E6E73]"
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              ) : null}

              {/* Store Integrity & Undo Telemetry */}
              <footer className="pt-2.5 border-t border-[#E4E2DA] flex items-center justify-between gap-2 text-[0.625rem] text-[#6E6E73] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1 text-[#111113]">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>
                    Math {isReconciled ? "PASS" : "DIFF"} · Δ
                    {formatTaka(reconciliationDiff)}
                  </span>
                </span>
                <span>
                  Undo: {undoDepth} · Redo: {redoDepth}
                </span>
              </footer>
            </div>
          </ReceiptPaper>
        </motion.div>
      </div>

      {/* Zero-height seam anchor directly above FriendDock for ContactsDrawer & Undo Toast */}
      {isStageTwo ? (
        <div className="relative z-30 h-0 overflow-visible">
          <div className="absolute bottom-1 inset-x-0 flex flex-col gap-1.5 overflow-visible pointer-events-none">
            {/* Undo Toast */}
            <AnimatePresence>
              {undoToast ? (
                <motion.div
                  key={undoToast.id}
                  role="status"
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-auto mx-3 z-40 flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-[#141418]/95 px-3 py-2 text-[#F6F5F0] shadow-[0_12px_28px_rgba(0,0,0,0.6)] backdrop-blur-md"
                >
                  <span className="text-[0.75rem] font-medium truncate">
                    {undoToast.message}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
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
                      onClick={() => setUndoToast(null)}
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
      ) : null}

      {/* Bottom Friend Dock (Stage 2 Thumb Zone) */}
      {isStageTwo ? (
        <FriendDock
          dockRef={dockRef}
          dropSlotRef={dropSlotRef}
          isDrawerOpen={isDrawerOpen}
          onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
          isDockDropActive={isDockDropActive}
          onRemoveFriendWithToast={handleRemoveFriendWithToast}
        />
      ) : null}

      {/* Live Region for Screen Reader Announcements */}
      <p role="status" aria-live="polite" className="sr-only">
        {liveNotice}
      </p>
    </div>
  );
}

function FeeStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="rounded-md border border-[#E4E2DA] bg-[#FAF9F5] px-2 py-1.5 flex flex-col gap-1">
      <div className="flex items-center justify-between text-[0.625rem]">
        <span className="font-semibold text-[#6E6E73] uppercase tracking-wider">
          {label}
        </span>
        <span className="font-mono font-semibold text-[#111113] tabular-nums">
          {value}%
        </span>
      </div>
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 5))}
          aria-label={`Decrease ${label} percentage`}
          className="flex-1 min-h-6 rounded border border-[#E4E2DA] bg-[#F6F5F0] text-[#111113] hover:bg-[#ECEAE2] flex items-center justify-center cursor-pointer"
        >
          <Minus className="w-2.5 h-2.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onChange(value + 5)}
          aria-label={`Increase ${label} percentage`}
          className="flex-1 min-h-6 rounded border border-[#E4E2DA] bg-[#F6F5F0] text-[#111113] hover:bg-[#ECEAE2] flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-2.5 h-2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
