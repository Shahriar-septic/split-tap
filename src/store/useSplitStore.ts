"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
} from "react";
import {
  DEFAULT_CONTACTS,
  PINNED_FRIEND_IDS,
  PRESET_RECEIPTS,
  createInitialSnapshot,
} from "@/data/presets";

const PINNED_FRIEND_ID_SET = new Set(PINNED_FRIEND_IDS);

function ensurePinnedFriends(friendIds: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const id of PINNED_FRIEND_IDS) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  for (const id of friendIds) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}
import type {
  AvatarColor,
  Contact,
  FeeSplitMode,
  FriendAssignedItemSummary,
  FriendSplitSummary,
  ItemAssignment,
  ItemBreakdown,
  ItemFriendAllocation,
  Receipt,
  ReceiptConfigState,
  ShowcaseStage,
  SplitSnapshot,
  SplitStoreState,
  SplitSummary,
} from "@/types/split";

const AVATAR_PALETTE: { color: AvatarColor; colorName: string }[] = [
  { color: "#E5484D", colorName: "Vermilion" },
  { color: "#2563EB", colorName: "Cobalt" },
  { color: "#10B981", colorName: "Emerald" },
  { color: "#F59E0B", colorName: "Amber" },
  { color: "#8B5CF6", colorName: "Violet" },
  { color: "#06B6D4", colorName: "Teal" },
  { color: "#EC4899", colorName: "Rose" },
  { color: "#6366F1", colorName: "Indigo" },
];

const MAX_UNDO_HISTORY = 100;

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatTaka(
  amount: number,
  options: { alwaysDecimals?: boolean; currency?: string } = {}
): string {
  const { alwaysDecimals = true, currency = "৳" } = options;
  const rounded = roundCurrency(amount);
  const abs = Math.abs(rounded);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.001;
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: alwaysDecimals || !isWhole ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return rounded < 0 ? `-${currency}${formatted}` : `${currency}${formatted}`;
}

export function getAvatarContrastInk(hex: AvatarColor): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  return luminance > 0.179 ? "#111113" : "#FFFFFF";
}

export type SplitAction =
  | { type: "SELECT_RECEIPT"; receiptId: string }
  | { type: "ADD_FRIEND"; friendId: string }
  | { type: "REMOVE_FRIEND"; friendId: string }
  | {
    type: "CREATE_FRIEND";
    name: string;
    paymentHandle?: string;
    seatImmediately?: boolean;
  }
  | {
    type: "SEAT_FRIEND_AND_ASSIGN_ITEM";
    friendId: string;
    itemId: string;
  }
  | { type: "ASSIGN_ITEM_SINGLE"; itemId: string; friendId: string }
  | { type: "TOGGLE_FRACTIONAL_SPLIT"; itemId: string; friendId: string }
  | {
    type: "SET_FRACTIONAL_SHARES";
    itemId: string;
    shares: Record<string, number>;
  }
  | {
    type: "SET_QUANTITY_ALLOCATION";
    itemId: string;
    friendId: string;
    units: number;
  }
  | {
    type: "ADJUST_QUANTITY_DELTA";
    itemId: string;
    friendId: string;
    delta: number;
  }
  | { type: "SPLIT_ITEM_EQUALLY"; itemId: string }
  | { type: "SPLIT_REMAINING_EVENLY" }
  | { type: "CLEAR_ITEM_ASSIGNMENT"; itemId: string }
  | { type: "SET_VAT_RATE"; vatRate: number }
  | { type: "SET_SERVICE_CHARGE_RATE"; serviceChargeRate: number }
  | { type: "SET_TIP_RATE"; tipRate: number; coalesce?: boolean }
  | { type: "SET_FEE_SPLIT_MODE"; mode: FeeSplitMode }
  | { type: "TOGGLE_PAID_FRIEND"; friendId: string }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "SET_STAGE"; stage: ShowcaseStage }
  | { type: "RESET_DEMO" };

export function createInitialStoreState(): SplitStoreState {
  const present = createInitialSnapshot();
  return {
    present,
    undoStack: [],
    redoStack: [],
    activeStage: 1,
    contacts: present.contacts,
    receipts: PRESET_RECEIPTS,
  };
}

function getReceiptConfig(
  snapshot: SplitSnapshot,
  receipt: Receipt
): ReceiptConfigState {
  return (
    snapshot.receiptStates[receipt.id] ?? {
      assignments: {},
      vatRate: receipt.vatRate,
      serviceChargeRate: receipt.serviceChargeRate,
      tipRate: receipt.tipRate,
      feeSplitMode: "proportional",
      paidFriendIds: [],
    }
  );
}

function updateActiveReceiptConfig(
  snapshot: SplitSnapshot,
  receipt: Receipt,
  updater: (config: ReceiptConfigState) => ReceiptConfigState
): SplitSnapshot {
  const currentConfig = getReceiptConfig(snapshot, receipt);
  const nextConfig = updater(currentConfig);
  if (nextConfig === currentConfig) return snapshot;

  return {
    ...snapshot,
    receiptStates: {
      ...snapshot.receiptStates,
      [receipt.id]: nextConfig,
    },
  };
}

function stripFriendFromAssignment(
  assignment: ItemAssignment,
  friendId: string
): ItemAssignment | undefined {
  if (assignment.mode === "fractional") {
    if (!(friendId in assignment.shares)) return assignment;
    const nextShares = { ...assignment.shares };
    delete nextShares[friendId];
    return Object.keys(nextShares).length > 0
      ? { mode: "fractional", shares: nextShares }
      : undefined;
  }

  if (!(friendId in assignment.quantities)) return assignment;
  const nextQuantities = { ...assignment.quantities };
  delete nextQuantities[friendId];
  return Object.keys(nextQuantities).length > 0
    ? { mode: "quantity", quantities: nextQuantities }
    : undefined;
}

function commitMutation(
  state: SplitStoreState,
  nextPresent: SplitSnapshot
): SplitStoreState {
  if (nextPresent === state.present) return state;
  return {
    ...state,
    present: nextPresent,
    contacts: nextPresent.contacts,
    undoStack: [
      ...state.undoStack.slice(-(MAX_UNDO_HISTORY - 1)),
      state.present,
    ],
    redoStack: [],
  };
}

function buildCustomContact(
  rawName: string,
  rawPaymentHandle: string | undefined,
  existingContacts: Contact[]
): Contact | null {
  const name = rawName.trim().replace(/\s+/g, " ");
  if (!name) return null;

  const words = name.split(" ");
  const shortName = words[0];
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const baseSlug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "friend";

  const existingIds = new Set(existingContacts.map((c) => c.id));
  let id = baseSlug;
  let suffix = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const paletteEntry = AVATAR_PALETTE[existingContacts.length % AVATAR_PALETTE.length];
  const suffixNum = String(100000 + ((existingContacts.length * 17389) % 899999));
  const paymentHandle =
    rawPaymentHandle?.trim() ||
    `${existingContacts.length % 2 === 0 ? "bKash" : "Nagad"} · 01711-${suffixNum}`;

  return {
    id,
    name,
    shortName,
    initials,
    color: paletteEntry.color,
    colorName: paletteEntry.colorName,
    paymentHandle,
  };
}

function clampRate(rate: number, max = 100): number {
  if (!Number.isFinite(rate)) return 0;
  return Math.max(0, Math.min(max, roundCurrency(rate)));
}

export function splitReducer(
  state: SplitStoreState,
  action: SplitAction
): SplitStoreState {
  const { present, receipts } = state;
  const contacts = present.contacts;
  const activeReceipt =
    receipts.find((r) => r.id === present.activeReceiptId) ?? receipts[0];

  switch (action.type) {
    case "SELECT_RECEIPT": {
      if (
        action.receiptId === present.activeReceiptId ||
        !receipts.some((r) => r.id === action.receiptId)
      ) {
        return state;
      }
      return commitMutation(state, {
        ...present,
        activeReceiptId: action.receiptId,
        activeFriendIds: ensurePinnedFriends(present.activeFriendIds),
      });
    }

    case "ADD_FRIEND": {
      const existsInContacts = contacts.some((c) => c.id === action.friendId);
      if (
        !existsInContacts ||
        present.activeFriendIds.includes(action.friendId)
      ) {
        return state;
      }
      return commitMutation(state, {
        ...present,
        activeFriendIds: ensurePinnedFriends([
          ...present.activeFriendIds,
          action.friendId,
        ]),
      });
    }

    case "REMOVE_FRIEND": {
      if (
        PINNED_FRIEND_ID_SET.has(action.friendId) ||
        !present.activeFriendIds.includes(action.friendId)
      ) {
        return state;
      }
      const nextActiveFriendIds = present.activeFriendIds.filter(
        (id) => id !== action.friendId
      );
      const nextReceiptStates: Record<string, ReceiptConfigState> = {};

      for (const [receiptId, cfg] of Object.entries(present.receiptStates)) {
        let changed = false;
        const nextAssignments: Record<string, ItemAssignment> = {};
        for (const [itemId, assignment] of Object.entries(cfg.assignments)) {
          const cleaned = stripFriendFromAssignment(
            assignment,
            action.friendId
          );
          if (cleaned !== assignment) changed = true;
          if (cleaned) nextAssignments[itemId] = cleaned;
        }
        const nextPaid = (cfg.paidFriendIds ?? []).filter(
          (id) => id !== action.friendId
        );
        const paidChanged = nextPaid.length !== (cfg.paidFriendIds ?? []).length;
        nextReceiptStates[receiptId] =
          changed || paidChanged
            ? { ...cfg, assignments: nextAssignments, paidFriendIds: nextPaid }
            : cfg;
      }

      return commitMutation(state, {
        ...present,
        activeFriendIds: nextActiveFriendIds,
        receiptStates: nextReceiptStates,
      });
    }

    case "CREATE_FRIEND": {
      const created = buildCustomContact(
        action.name,
        action.paymentHandle,
        contacts
      );
      if (!created) return state;

      return commitMutation(state, {
        ...present,
        contacts: [...contacts, created],
        activeFriendIds: action.seatImmediately
          ? [...present.activeFriendIds, created.id]
          : present.activeFriendIds,
      });
    }

    case "SEAT_FRIEND_AND_ASSIGN_ITEM": {
      const existsInContacts = contacts.some((c) => c.id === action.friendId);
      const item = activeReceipt.items.find((it) => it.id === action.itemId);
      if (!existsInContacts || !item) return state;

      const nextActiveFriendIds = present.activeFriendIds.includes(
        action.friendId
      )
        ? present.activeFriendIds
        : [...present.activeFriendIds, action.friendId];

      const withSeated: SplitSnapshot = {
        ...present,
        activeFriendIds: nextActiveFriendIds,
      };

      const nextPresent = updateActiveReceiptConfig(
        withSeated,
        activeReceipt,
        (cfg) => {
          const existing = cfg.assignments[action.itemId];
          if (!existing) {
            return {
              ...cfg,
              assignments: {
                ...cfg.assignments,
                [action.itemId]: {
                  mode: "fractional",
                  shares: { [action.friendId]: 1 },
                },
              },
            };
          }

          if (existing.mode === "fractional") {
            if (action.friendId in existing.shares) return cfg;
            return {
              ...cfg,
              assignments: {
                ...cfg.assignments,
                [action.itemId]: {
                  mode: "fractional",
                  shares: { ...existing.shares, [action.friendId]: 1 },
                },
              },
            };
          }

          // Quantity mode: add +1 unit if capacity remains
          const assignedSum = Object.values(existing.quantities).reduce(
            (sum, qty) => sum + qty,
            0
          );
          if (assignedSum >= item.quantity) return cfg;
          const currentUnits = existing.quantities[action.friendId] ?? 0;
          return {
            ...cfg,
            assignments: {
              ...cfg.assignments,
              [action.itemId]: {
                mode: "quantity",
                quantities: {
                  ...existing.quantities,
                  [action.friendId]: Math.min(
                    item.quantity - (assignedSum - currentUnits),
                    currentUnits + 1
                  ),
                },
              },
            },
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "ASSIGN_ITEM_SINGLE": {
      if (!present.activeFriendIds.includes(action.friendId)) return state;
      if (!activeReceipt.items.some((item) => item.id === action.itemId)) {
        return state;
      }

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          const current = cfg.assignments[action.itemId];
          if (
            current?.mode === "fractional" &&
            Object.keys(current.shares).length === 1 &&
            current.shares[action.friendId] === 1
          ) {
            return cfg;
          }
          return {
            ...cfg,
            assignments: {
              ...cfg.assignments,
              [action.itemId]: {
                mode: "fractional",
                shares: { [action.friendId]: 1 },
              },
            },
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "TOGGLE_FRACTIONAL_SPLIT": {
      if (!present.activeFriendIds.includes(action.friendId)) return state;
      if (!activeReceipt.items.some((item) => item.id === action.itemId)) {
        return state;
      }

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          const existing = cfg.assignments[action.itemId];
          const baseShares =
            existing?.mode === "fractional" ? { ...existing.shares } : {};

          if (action.friendId in baseShares) {
            delete baseShares[action.friendId];
          } else {
            baseShares[action.friendId] = 1;
          }

          const nextAssignments = { ...cfg.assignments };
          if (Object.keys(baseShares).length === 0) {
            delete nextAssignments[action.itemId];
          } else {
            nextAssignments[action.itemId] = {
              mode: "fractional",
              shares: baseShares,
            };
          }

          return {
            ...cfg,
            assignments: nextAssignments,
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "SET_FRACTIONAL_SHARES": {
      if (!activeReceipt.items.some((item) => item.id === action.itemId)) {
        return state;
      }
      const activeSet = new Set(present.activeFriendIds);
      const validShares: Record<string, number> = {};
      for (const [friendId, weight] of Object.entries(action.shares)) {
        if (activeSet.has(friendId) && Number.isFinite(weight) && weight > 0) {
          validShares[friendId] = weight;
        }
      }

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          const nextAssignments = { ...cfg.assignments };
          if (Object.keys(validShares).length === 0) {
            if (!(action.itemId in nextAssignments)) return cfg;
            delete nextAssignments[action.itemId];
          } else {
            nextAssignments[action.itemId] = {
              mode: "fractional",
              shares: validShares,
            };
          }
          return {
            ...cfg,
            assignments: nextAssignments,
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "SET_QUANTITY_ALLOCATION": {
      if (!present.activeFriendIds.includes(action.friendId)) return state;
      const item = activeReceipt.items.find((it) => it.id === action.itemId);
      if (!item) return state;

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          const existing = cfg.assignments[action.itemId];
          const baseQuantities =
            existing?.mode === "quantity" ? { ...existing.quantities } : {};

          let otherTotal = 0;
          for (const [fid, qty] of Object.entries(baseQuantities)) {
            if (fid !== action.friendId) otherTotal += qty;
          }

          const maxAllowed = Math.max(0, item.quantity - otherTotal);
          const sanitized = Number.isFinite(action.units)
            ? Math.max(0, Math.min(maxAllowed, action.units))
            : 0;

          if ((baseQuantities[action.friendId] ?? 0) === sanitized && existing?.mode === "quantity") {
            return cfg;
          }

          if (sanitized <= 0) {
            delete baseQuantities[action.friendId];
          } else {
            baseQuantities[action.friendId] = sanitized;
          }

          const nextAssignments = { ...cfg.assignments };
          if (Object.keys(baseQuantities).length === 0) {
            delete nextAssignments[action.itemId];
          } else {
            nextAssignments[action.itemId] = {
              mode: "quantity",
              quantities: baseQuantities,
            };
          }

          return {
            ...cfg,
            assignments: nextAssignments,
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "ADJUST_QUANTITY_DELTA": {
      if (!present.activeFriendIds.includes(action.friendId)) return state;
      const item = activeReceipt.items.find((it) => it.id === action.itemId);
      if (!item) return state;

      const cfg = getReceiptConfig(present, activeReceipt);
      const existing = cfg.assignments[action.itemId];
      const currentUnits =
        existing?.mode === "quantity"
          ? existing.quantities[action.friendId] ?? 0
          : 0;

      return splitReducer(state, {
        type: "SET_QUANTITY_ALLOCATION",
        itemId: action.itemId,
        friendId: action.friendId,
        units: currentUnits + action.delta,
      });
    }

    case "SPLIT_ITEM_EQUALLY": {
      if (present.activeFriendIds.length === 0) return state;
      if (!activeReceipt.items.some((item) => item.id === action.itemId)) {
        return state;
      }

      const shares: Record<string, number> = {};
      for (const friendId of present.activeFriendIds) {
        shares[friendId] = 1;
      }

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => ({
          ...cfg,
          assignments: {
            ...cfg.assignments,
            [action.itemId]: { mode: "fractional", shares },
          },
        })
      );

      return commitMutation(state, nextPresent);
    }

    case "SPLIT_REMAINING_EVENLY": {
      if (present.activeFriendIds.length === 0) return state;

      const equalShares: Record<string, number> = {};
      for (const friendId of present.activeFriendIds) {
        equalShares[friendId] = 1;
      }

      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          let changed = false;
          const nextAssignments: Record<string, ItemAssignment> = {
            ...cfg.assignments,
          };

          for (const item of activeReceipt.items) {
            const existing = cfg.assignments[item.id];
            if (!existing) {
              nextAssignments[item.id] = {
                mode: "fractional",
                shares: { ...equalShares },
              };
              changed = true;
              continue;
            }

            if (existing.mode === "fractional") {
              const hasActive = Object.entries(existing.shares).some(
                ([fid, w]) => present.activeFriendIds.includes(fid) && w > 0
              );
              if (!hasActive) {
                nextAssignments[item.id] = {
                  mode: "fractional",
                  shares: { ...equalShares },
                };
                changed = true;
              }
              continue;
            }

            // Quantity mode: distribute any leftover units evenly across active friends
            const activeSet = new Set(present.activeFriendIds);
            let assignedSum = 0;
            const nextQuantities: Record<string, number> = {};
            for (const [fid, qty] of Object.entries(existing.quantities)) {
              if (activeSet.has(fid) && qty > 0) {
                nextQuantities[fid] = qty;
                assignedSum += qty;
              }
            }
            const remainingUnits = Math.max(0, item.quantity - assignedSum);
            if (remainingUnits > 0.0001) {
              const deltaPerFriend =
                remainingUnits / present.activeFriendIds.length;
              for (const fid of present.activeFriendIds) {
                nextQuantities[fid] =
                  (nextQuantities[fid] ?? 0) + deltaPerFriend;
              }
              nextAssignments[item.id] = {
                mode: "quantity",
                quantities: nextQuantities,
              };
              changed = true;
            }
          }

          if (!changed) return cfg;
          return {
            ...cfg,
            assignments: nextAssignments,
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "CLEAR_ITEM_ASSIGNMENT": {
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          if (!(action.itemId in cfg.assignments)) return cfg;
          const nextAssignments = { ...cfg.assignments };
          delete nextAssignments[action.itemId];
          return {
            ...cfg,
            assignments: nextAssignments,
          };
        }
      );

      return commitMutation(state, nextPresent);
    }

    case "SET_VAT_RATE": {
      const nextRate = clampRate(action.vatRate, 50);
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          if (cfg.vatRate === nextRate) return cfg;
          return { ...cfg, vatRate: nextRate };
        }
      );
      return commitMutation(state, nextPresent);
    }

    case "SET_SERVICE_CHARGE_RATE": {
      const nextRate = clampRate(action.serviceChargeRate, 50);
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          if (cfg.serviceChargeRate === nextRate) return cfg;
          return { ...cfg, serviceChargeRate: nextRate };
        }
      );
      return commitMutation(state, nextPresent);
    }

    case "SET_TIP_RATE": {
      const nextRate = clampRate(action.tipRate, 100);
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          if (cfg.tipRate === nextRate) return cfg;
          return { ...cfg, tipRate: nextRate };
        }
      );
      if (nextPresent === state.present) return state;
      if (action.coalesce) {
        return {
          ...state,
          present: nextPresent,
          contacts: nextPresent.contacts,
          redoStack: [],
        };
      }
      return commitMutation(state, nextPresent);
    }

    case "SET_FEE_SPLIT_MODE": {
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          if (cfg.feeSplitMode === action.mode) return cfg;
          return { ...cfg, feeSplitMode: action.mode };
        }
      );
      return commitMutation(state, nextPresent);
    }

    case "TOGGLE_PAID_FRIEND": {
      if (!present.activeFriendIds.includes(action.friendId)) return state;
      const nextPresent = updateActiveReceiptConfig(
        present,
        activeReceipt,
        (cfg) => {
          const currentPaid = cfg.paidFriendIds ?? [];
          const nextPaid = currentPaid.includes(action.friendId)
            ? currentPaid.filter((id) => id !== action.friendId)
            : [...currentPaid, action.friendId];
          return { ...cfg, paidFriendIds: nextPaid };
        }
      );
      return commitMutation(state, nextPresent);
    }

    case "UNDO": {
      if (state.undoStack.length === 0) return state;
      const previous = state.undoStack[state.undoStack.length - 1];
      return {
        ...state,
        present: previous,
        contacts: previous.contacts,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, state.present],
      };
    }

    case "REDO": {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1];
      return {
        ...state,
        present: next,
        contacts: next.contacts,
        undoStack: [...state.undoStack, state.present],
        redoStack: state.redoStack.slice(0, -1),
      };
    }

    case "SET_STAGE": {
      if (state.activeStage === action.stage) return state;
      return {
        ...state,
        activeStage: action.stage,
      };
    }

    case "RESET_DEMO": {
      return createInitialStoreState();
    }

    default:
      return state;
  }
}

export function selectSplitSummary(
  present: SplitSnapshot,
  contacts: Contact[] = DEFAULT_CONTACTS,
  receipts: Receipt[] = PRESET_RECEIPTS
): SplitSummary {
  const receipt =
    receipts.find((r) => r.id === present.activeReceiptId) ?? receipts[0];
  const config = getReceiptConfig(present, receipt);

  const contactById = new Map(contacts.map((c) => [c.id, c]));
  const activeFriends: Contact[] = [];
  const activeFriendIdSet = new Set<string>();

  for (const friendId of present.activeFriendIds) {
    const contact = contactById.get(friendId);
    if (contact && !activeFriendIdSet.has(friendId)) {
      activeFriends.push(contact);
      activeFriendIdSet.add(friendId);
    }
  }

  const availableContacts = contacts.filter(
    (c) => !activeFriendIdSet.has(c.id)
  );

  const friendItemSubtotals = new Map<string, number>();
  const friendAssignedItems = new Map<string, FriendAssignedItemSummary[]>();
  for (const friend of activeFriends) {
    friendItemSubtotals.set(friend.id, 0);
    friendAssignedItems.set(friend.id, []);
  }

  let receiptSubtotal = 0;
  let assignedSubtotal = 0;

  const itemBreakdowns: ItemBreakdown[] = receipt.items.map((item) => {
    const lineTotal = item.quantity * item.unitPrice;
    receiptSubtotal += lineTotal;

    const assignment = config.assignments[item.id];
    const allocations: Record<string, ItemFriendAllocation> = {};

    if (!assignment) {
      return {
        item,
        lineTotal,
        mode: "unassigned",
        assignedAmount: 0,
        unassignedAmount: lineTotal,
        assignedUnits: 0,
        unassignedUnits: item.quantity,
        allocations,
      };
    }

    if (assignment.mode === "fractional") {
      const entries = Object.entries(assignment.shares).filter(
        ([friendId, weight]) => activeFriendIdSet.has(friendId) && weight > 0
      );

      if (entries.length === 0) {
        return {
          item,
          lineTotal,
          mode: "unassigned",
          assignedAmount: 0,
          unassignedAmount: lineTotal,
          assignedUnits: 0,
          unassignedUnits: item.quantity,
          allocations,
        };
      }

      const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
      const isEqualWeights = entries.every(
        ([, weight]) => Math.abs(weight - entries[0][1]) < 1e-9
      );

      for (const [friendId, weight] of entries) {
        const fraction = weight / totalWeight;
        const amount = lineTotal * fraction;
        const shareLabel = isEqualWeights
          ? entries.length === 1
            ? "Full"
            : `1/${entries.length}`
          : `${weight}/${totalWeight}`;

        allocations[friendId] = {
          friendId,
          amount,
          shareLabel,
        };

        friendItemSubtotals.set(
          friendId,
          (friendItemSubtotals.get(friendId) ?? 0) + amount
        );
        friendAssignedItems.get(friendId)?.push({
          itemId: item.id,
          name: item.name,
          amount,
          shareLabel,
        });
      }

      assignedSubtotal += lineTotal;

      return {
        item,
        lineTotal,
        mode: "fractional",
        assignedAmount: lineTotal,
        unassignedAmount: 0,
        assignedUnits: item.quantity,
        unassignedUnits: 0,
        allocations,
      };
    }

    // Quantity mode
    const rawEntries = Object.entries(assignment.quantities).filter(
      ([friendId, units]) => activeFriendIdSet.has(friendId) && units > 0
    );

    if (rawEntries.length === 0) {
      return {
        item,
        lineTotal,
        mode: "unassigned",
        assignedAmount: 0,
        unassignedAmount: lineTotal,
        assignedUnits: 0,
        unassignedUnits: item.quantity,
        allocations,
      };
    }

    const rawUnitsSum = rawEntries.reduce((sum, [, units]) => sum + units, 0);
    const scale =
      rawUnitsSum > item.quantity ? item.quantity / rawUnitsSum : 1;

    let itemAssignedUnits = 0;
    for (const [friendId, rawUnits] of rawEntries) {
      const units = rawUnits * scale;
      const amount = units * item.unitPrice;
      const shareLabel = `${roundCurrency(units)}/${item.quantity}`;
      itemAssignedUnits += units;

      allocations[friendId] = {
        friendId,
        amount,
        shareLabel,
        units,
      };

      friendItemSubtotals.set(
        friendId,
        (friendItemSubtotals.get(friendId) ?? 0) + amount
      );
      friendAssignedItems.get(friendId)?.push({
        itemId: item.id,
        name: item.name,
        amount,
        shareLabel,
      });
    }

    const unassignedUnits = Math.max(0, item.quantity - itemAssignedUnits);
    const assignedAmount = itemAssignedUnits * item.unitPrice;
    const unassignedAmount = Math.max(0, lineTotal - assignedAmount);
    assignedSubtotal += assignedAmount;

    return {
      item,
      lineTotal,
      mode: "quantity",
      assignedAmount,
      unassignedAmount,
      assignedUnits: itemAssignedUnits,
      unassignedUnits,
      allocations,
    };
  });

  const unassignedTotal = Math.max(0, receiptSubtotal - assignedSubtotal);
  const vatAmount = receiptSubtotal * (config.vatRate / 100);
  const serviceChargeAmount =
    receiptSubtotal * (config.serviceChargeRate / 100);
  const tipAmount = receiptSubtotal * (config.tipRate / 100);
  const totalFees = vatAmount + serviceChargeAmount + tipAmount;
  const receiptGrandTotal = receiptSubtotal + totalFees;

  const paidSet = new Set(config.paidFriendIds ?? []);

  const friendSummaries: FriendSplitSummary[] = activeFriends.map((contact) => {
    const itemSubtotal = friendItemSubtotals.get(contact.id) ?? 0;

    let vat = 0;
    let serviceCharge = 0;
    let tip = 0;

    if (config.feeSplitMode === "proportional") {
      const ratio = receiptSubtotal > 0 ? itemSubtotal / receiptSubtotal : 0;
      vat = vatAmount * ratio;
      serviceCharge = serviceChargeAmount * ratio;
      tip = tipAmount * ratio;
    } else if (activeFriends.length > 0) {
      const count = activeFriends.length;
      vat = vatAmount / count;
      serviceCharge = serviceChargeAmount / count;
      tip = tipAmount / count;
    }

    const total = itemSubtotal + vat + serviceCharge + tip;

    return {
      contact,
      itemSubtotal,
      vat,
      serviceCharge,
      tip,
      total,
      isPaid: paidSet.has(contact.id),
      assignedItems: friendAssignedItems.get(contact.id) ?? [],
    };
  });

  const unassignedFees =
    config.feeSplitMode === "proportional"
      ? totalFees * (receiptSubtotal > 0 ? unassignedTotal / receiptSubtotal : 0)
      : activeFriends.length === 0
        ? totalFees
        : 0;

  const unassignedGrandTotal = unassignedTotal + unassignedFees;

  return {
    receipt,
    config,
    activeFriends,
    availableContacts,
    itemBreakdowns,
    friendSummaries,
    receiptSubtotal,
    assignedSubtotal,
    unassignedTotal,
    vatAmount,
    serviceChargeAmount,
    tipAmount,
    totalFees,
    receiptGrandTotal,
    unassignedGrandTotal,
    isFullyAssigned: unassignedTotal < 0.005,
  };
}

interface SplitContextValue {
  state: SplitStoreState;
  summary: SplitSummary;
  canUndo: boolean;
  canRedo: boolean;
  undoDepth: number;
  redoDepth: number;
  dispatch: React.Dispatch<SplitAction>;
  selectReceipt: (receiptId: string) => void;
  addFriend: (friendId: string) => void;
  removeFriend: (friendId: string) => void;
  createFriend: (
    name: string,
    paymentHandle?: string,
    seatImmediately?: boolean
  ) => void;
  seatFriendAndAssignItem: (friendId: string, itemId: string) => void;
  assignItemSingle: (itemId: string, friendId: string) => void;
  toggleFractionalSplit: (itemId: string, friendId: string) => void;
  setFractionalShares: (itemId: string, shares: Record<string, number>) => void;
  setQuantityAllocation: (
    itemId: string,
    friendId: string,
    units: number
  ) => void;
  adjustQuantityDelta: (
    itemId: string,
    friendId: string,
    delta: number
  ) => void;
  splitItemEqually: (itemId: string) => void;
  splitRemainingEvenly: () => void;
  clearItemAssignment: (itemId: string) => void;
  setVatRate: (vatRate: number) => void;
  setServiceChargeRate: (serviceChargeRate: number) => void;
  setTipRate: (tipRate: number, options?: { coalesce?: boolean }) => void;
  setFeeSplitMode: (mode: FeeSplitMode) => void;
  togglePaidFriend: (friendId: string) => void;
  undo: () => void;
  redo: () => void;
  setStage: (stage: ShowcaseStage) => void;
  resetDemo: () => void;
}

const SplitContext = createContext<SplitContextValue | null>(null);

export function createBoardPresetState(stage: ShowcaseStage): SplitStoreState {
  const base = createInitialStoreState();
  if (stage === 1) return base;

  if (stage === 2) {
    return {
      ...base,
      activeStage: 2,
      present: {
        ...base.present,
        receiptStates: {
          ...base.present.receiptStates,
          "friday-dinner": {
            ...base.present.receiptStates["friday-dinner"],
            assignments: {
              "fd-nachos": {
                mode: "fractional",
                shares: { rafi: 1, oishee: 1 },
              },
              "fd-lemon-mint": {
                mode: "quantity",
                quantities: { rafi: 2, sadaf: 1 },
              },
            },
          },
        },
      },
    };
  }

  if (stage === 3) {
    const state3: SplitStoreState = {
      ...base,
      activeStage: 3,
      present: {
        ...base.present,
        receiptStates: {
          ...base.present.receiptStates,
          "friday-dinner": {
            ...base.present.receiptStates["friday-dinner"],
            tipRate: 10,
            assignments: {
              "fd-nachos": {
                mode: "fractional",
                shares: { rafi: 1, oishee: 1, sadaf: 1 },
              },
              "fd-lemon-mint": {
                mode: "quantity",
                quantities: { rafi: 2, oishee: 1, sadaf: 1 },
              },
              "fd-chicken": {
                mode: "quantity",
                quantities: { rafi: 1, oishee: 1 },
              },
              "fd-pasta": {
                mode: "fractional",
                shares: { sadaf: 1 },
              },
              "fd-calamari": {
                mode: "fractional",
                shares: { rafi: 1, oishee: 1 },
              },
            },
          },
        },
      },
    };
    return state3;
  }

  return {
    ...base,
    activeStage: 4,
    present: {
      ...base.present,
      activeFriendIds: ["rafi", "oishee", "sadaf", "tazwar", "nabil"],
      receiptStates: {
        ...base.present.receiptStates,
        "friday-dinner": {
          ...base.present.receiptStates["friday-dinner"],
          tipRate: 10,
          paidFriendIds: ["rafi", "oishee"],
          assignments: {
            "fd-nachos": {
              mode: "fractional",
              shares: { rafi: 1, oishee: 1, sadaf: 1 },
            },
            "fd-lemon-mint": {
              mode: "quantity",
              quantities: { rafi: 1, oishee: 1, sadaf: 1, tazwar: 1 },
            },
            "fd-chicken": {
              mode: "quantity",
              quantities: { rafi: 1, nabil: 1 },
            },
            "fd-pasta": {
              mode: "fractional",
              shares: { oishee: 1 },
            },
            "fd-calamari": {
              mode: "fractional",
              shares: { rafi: 1, tazwar: 1 },
            },
            "fd-naan": {
              mode: "fractional",
              shares: { rafi: 1, oishee: 1, sadaf: 1, nabil: 1 },
            },
            "fd-tiramisu": {
              mode: "fractional",
              shares: { sadaf: 1, nabil: 1 },
            },
          },
        },
      },
    },
  };
}

export function SplitProvider({
  children,
  initialState,
}: {
  children: React.ReactNode;
  initialState?: SplitStoreState;
}) {
  const [state, dispatch] = useReducer(
    splitReducer,
    initialState,
    (init) => init ?? createInitialStoreState()
  );

  const summary = useMemo(
    () =>
      selectSplitSummary(
        state.present,
        state.present.contacts,
        state.receipts
      ),
    [state.present, state.receipts]
  );

  const selectReceipt = useCallback(
    (receiptId: string) => dispatch({ type: "SELECT_RECEIPT", receiptId }),
    []
  );
  const addFriend = useCallback(
    (friendId: string) => dispatch({ type: "ADD_FRIEND", friendId }),
    []
  );
  const removeFriend = useCallback(
    (friendId: string) => dispatch({ type: "REMOVE_FRIEND", friendId }),
    []
  );
  const createFriend = useCallback(
    (name: string, paymentHandle?: string, seatImmediately = false) =>
      dispatch({
        type: "CREATE_FRIEND",
        name,
        paymentHandle,
        seatImmediately,
      }),
    []
  );
  const seatFriendAndAssignItem = useCallback(
    (friendId: string, itemId: string) =>
      dispatch({ type: "SEAT_FRIEND_AND_ASSIGN_ITEM", friendId, itemId }),
    []
  );
  const assignItemSingle = useCallback(
    (itemId: string, friendId: string) =>
      dispatch({ type: "ASSIGN_ITEM_SINGLE", itemId, friendId }),
    []
  );
  const toggleFractionalSplit = useCallback(
    (itemId: string, friendId: string) =>
      dispatch({ type: "TOGGLE_FRACTIONAL_SPLIT", itemId, friendId }),
    []
  );
  const setFractionalShares = useCallback(
    (itemId: string, shares: Record<string, number>) =>
      dispatch({ type: "SET_FRACTIONAL_SHARES", itemId, shares }),
    []
  );
  const setQuantityAllocation = useCallback(
    (itemId: string, friendId: string, units: number) =>
      dispatch({ type: "SET_QUANTITY_ALLOCATION", itemId, friendId, units }),
    []
  );
  const adjustQuantityDelta = useCallback(
    (itemId: string, friendId: string, delta: number) =>
      dispatch({ type: "ADJUST_QUANTITY_DELTA", itemId, friendId, delta }),
    []
  );
  const splitItemEqually = useCallback(
    (itemId: string) => dispatch({ type: "SPLIT_ITEM_EQUALLY", itemId }),
    []
  );
  const splitRemainingEvenly = useCallback(
    () => dispatch({ type: "SPLIT_REMAINING_EVENLY" }),
    []
  );
  const clearItemAssignment = useCallback(
    (itemId: string) => dispatch({ type: "CLEAR_ITEM_ASSIGNMENT", itemId }),
    []
  );
  const setVatRate = useCallback(
    (vatRate: number) => dispatch({ type: "SET_VAT_RATE", vatRate }),
    []
  );
  const setServiceChargeRate = useCallback(
    (serviceChargeRate: number) =>
      dispatch({ type: "SET_SERVICE_CHARGE_RATE", serviceChargeRate }),
    []
  );
  const setTipRate = useCallback(
    (tipRate: number, options?: { coalesce?: boolean }) =>
      dispatch({
        type: "SET_TIP_RATE",
        tipRate,
        coalesce: options?.coalesce,
      }),
    []
  );
  const setFeeSplitMode = useCallback(
    (mode: FeeSplitMode) => dispatch({ type: "SET_FEE_SPLIT_MODE", mode }),
    []
  );
  const togglePaidFriend = useCallback(
    (friendId: string) => dispatch({ type: "TOGGLE_PAID_FRIEND", friendId }),
    []
  );
  const undo = useCallback(() => dispatch({ type: "UNDO" }), []);
  const redo = useCallback(() => dispatch({ type: "REDO" }), []);
  const setStage = useCallback(
    (stage: ShowcaseStage) => dispatch({ type: "SET_STAGE", stage }),
    []
  );
  const resetDemo = useCallback(() => dispatch({ type: "RESET_DEMO" }), []);

  const value = useMemo<SplitContextValue>(
    () => ({
      state,
      summary,
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      undoDepth: state.undoStack.length,
      redoDepth: state.redoStack.length,
      dispatch,
      selectReceipt,
      addFriend,
      removeFriend,
      createFriend,
      seatFriendAndAssignItem,
      assignItemSingle,
      toggleFractionalSplit,
      setFractionalShares,
      setQuantityAllocation,
      adjustQuantityDelta,
      splitItemEqually,
      splitRemainingEvenly,
      clearItemAssignment,
      setVatRate,
      setServiceChargeRate,
      setTipRate,
      setFeeSplitMode,
      togglePaidFriend,
      undo,
      redo,
      setStage,
      resetDemo,
    }),
    [
      state,
      summary,
      selectReceipt,
      addFriend,
      removeFriend,
      createFriend,
      seatFriendAndAssignItem,
      assignItemSingle,
      toggleFractionalSplit,
      setFractionalShares,
      setQuantityAllocation,
      adjustQuantityDelta,
      splitItemEqually,
      splitRemainingEvenly,
      clearItemAssignment,
      setVatRate,
      setServiceChargeRate,
      setTipRate,
      setFeeSplitMode,
      togglePaidFriend,
      undo,
      redo,
      setStage,
      resetDemo,
    ]
  );

  return React.createElement(SplitContext.Provider, { value }, children);
}

export function useSplitStore(): SplitContextValue {
  const ctx = useContext(SplitContext);
  if (!ctx) {
    throw new Error("useSplitStore must be used inside a SplitProvider");
  }
  return ctx;
}
