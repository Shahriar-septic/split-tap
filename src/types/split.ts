export type ShowcaseStage = 1 | 2 | 3 | 4;

export type AvatarColor =
  | "#E5484D" // Vermilion
  | "#2563EB" // Cobalt
  | "#10B981" // Emerald
  | "#F59E0B" // Amber
  | "#8B5CF6" // Violet
  | "#06B6D4" // Teal
  | "#EC4899" // Rose
  | "#6366F1"; // Indigo

export interface Contact {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  color: AvatarColor;
  colorName: string;
  paymentHandle: string;
  isSelf?: boolean;
  isPinned?: boolean;
}

export interface ReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  note?: string;
}

export interface Receipt {
  id: string;
  title: string;
  venue: string;
  dateLabel: string;
  receiptNumber: string;
  currency: "৳";
  vatRate: number;
  serviceChargeRate: number;
  tipRate: number;
  items: ReceiptItem[];
}

export type FeeSplitMode = "proportional" | "equal";

export type ItemAssignment =
  | {
      mode: "fractional";
      /** Positive share weights keyed by friendId (e.g. { rafi: 1, sadaf: 1 } => 1/2 each). */
      shares: Record<string, number>;
    }
  | {
      mode: "quantity";
      /** Assigned unit counts keyed by friendId (sum <= item.quantity). */
      quantities: Record<string, number>;
    };

export interface ReceiptConfigState {
  assignments: Record<string, ItemAssignment>;
  vatRate: number;
  serviceChargeRate: number;
  tipRate: number;
  feeSplitMode: FeeSplitMode;
  paidFriendIds: string[];
}

export interface SplitSnapshot {
  activeReceiptId: string;
  activeFriendIds: string[];
  contacts: Contact[];
  receiptStates: Record<string, ReceiptConfigState>;
}

export interface SplitStoreState {
  present: SplitSnapshot;
  undoStack: SplitSnapshot[];
  redoStack: SplitSnapshot[];
  activeStage: ShowcaseStage;
  contacts: Contact[];
  receipts: Receipt[];
}

export interface ItemFriendAllocation {
  friendId: string;
  amount: number;
  shareLabel: string;
  units?: number;
}

export interface ItemBreakdown {
  item: ReceiptItem;
  lineTotal: number;
  mode: "unassigned" | "fractional" | "quantity";
  assignedAmount: number;
  unassignedAmount: number;
  assignedUnits: number;
  unassignedUnits: number;
  allocations: Record<string, ItemFriendAllocation>;
}

export interface FriendAssignedItemSummary {
  itemId: string;
  name: string;
  amount: number;
  shareLabel: string;
}

export interface FriendSplitSummary {
  contact: Contact;
  itemSubtotal: number;
  vat: number;
  serviceCharge: number;
  tip: number;
  total: number;
  isPaid: boolean;
  assignedItems: FriendAssignedItemSummary[];
}

export interface SplitSummary {
  receipt: Receipt;
  config: ReceiptConfigState;
  activeFriends: Contact[];
  availableContacts: Contact[];
  itemBreakdowns: ItemBreakdown[];
  friendSummaries: FriendSplitSummary[];
  receiptSubtotal: number;
  assignedSubtotal: number;
  unassignedTotal: number;
  vatAmount: number;
  serviceChargeAmount: number;
  tipAmount: number;
  totalFees: number;
  receiptGrandTotal: number;
  unassignedGrandTotal: number;
  isFullyAssigned: boolean;
}
