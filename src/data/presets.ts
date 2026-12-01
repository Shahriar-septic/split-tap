import type { Contact, Receipt, ReceiptConfigState, SplitSnapshot } from "@/types/split";

export const COLLECTOR_BKASH_HANDLE = "bKash · 01778590696";

export const PINNED_FRIEND_IDS: readonly string[] = ["rafi", "oishee"];

export const DEFAULT_CONTACTS: Contact[] = [
  {
    id: "rafi",
    name: "Rafi (You)",
    shortName: "Rafi",
    initials: "RF",
    color: "#E5484D",
    colorName: "Vermilion",
    paymentHandle: COLLECTOR_BKASH_HANDLE,
    isSelf: true,
    isPinned: true,
  },
  {
    id: "oishee",
    name: "Oishee",
    shortName: "Oishee",
    initials: "OI",
    color: "#8B5CF6",
    colorName: "Violet",
    paymentHandle: "Nagad · 01816-339420",
    isPinned: true,
  },
  {
    id: "sadaf",
    name: "Sadaf",
    shortName: "Sadaf",
    initials: "SD",
    color: "#2563EB",
    colorName: "Cobalt",
    paymentHandle: "Nagad · 01819-402715",
  },
  {
    id: "tazwar",
    name: "Tazwar",
    shortName: "Tazwar",
    initials: "TZ",
    color: "#10B981",
    colorName: "Emerald",
    paymentHandle: "bKash · 01912-883410",
  },
  {
    id: "nabil",
    name: "Nabil",
    shortName: "Nabil",
    initials: "NB",
    color: "#F59E0B",
    colorName: "Amber",
    paymentHandle: "bKash · 01674-512098",
  },
  {
    id: "farhan",
    name: "Farhan",
    shortName: "Farhan",
    initials: "FR",
    color: "#8B5CF6",
    colorName: "Violet",
    paymentHandle: "Nagad · 01755-639124",
  },
  {
    id: "zara",
    name: "Zara",
    shortName: "Zara",
    initials: "ZR",
    color: "#06B6D4",
    colorName: "Teal",
    paymentHandle: "bKash · 01841-905312",
  },
  {
    id: "ayaan",
    name: "Ayaan",
    shortName: "Ayaan",
    initials: "AY",
    color: "#EC4899",
    colorName: "Rose",
    paymentHandle: "Nagad · 01798-334720",
  },
  {
    id: "mehedi",
    name: "Mehedi",
    shortName: "Mehedi",
    initials: "MH",
    color: "#6366F1",
    colorName: "Indigo",
    paymentHandle: "bKash · 01534-771205",
  },
];

export const DEFAULT_ACTIVE_FRIEND_IDS: string[] = ["rafi", "oishee", "sadaf"];

export const PRESET_RECEIPTS: Receipt[] = [
  {
    id: "friday-dinner",
    title: "Friday Dinner",
    venue: "The Atrium Kitchen · Banani",
    dateLabel: "Fri · 8:42 PM",
    receiptNumber: "#ST-4092",
    currency: "৳",
    vatRate: 15,
    serviceChargeRate: 10,
    tipRate: 0,
    items: [
      {
        id: "fd-nachos",
        name: "Loaded Nachos Platter",
        quantity: 1,
        unitPrice: 650,
        note: "Shared starter",
      },
      {
        id: "fd-lemon-mint",
        name: "Lemon Mint",
        quantity: 4,
        unitPrice: 170,
        note: "4 glasses",
      },
      {
        id: "fd-chicken",
        name: "Chargrilled Half Chicken",
        quantity: 2,
        unitPrice: 460,
      },
      {
        id: "fd-pasta",
        name: "Smoked Beef Alfredo",
        quantity: 1,
        unitPrice: 540,
      },
      {
        id: "fd-calamari",
        name: "Crispy Calamari Rings",
        quantity: 1,
        unitPrice: 320,
      },
      {
        id: "fd-naan",
        name: "Garlic Butter Naan",
        quantity: 2,
        unitPrice: 75,
      },
      {
        id: "fd-tiramisu",
        name: "Espresso Tiramisu Jar",
        quantity: 1,
        unitPrice: 150,
      },
    ],
  },
  {
    id: "cafe-study-run",
    title: "Café Study Run",
    venue: "North End Roastery · Dhanmondi",
    dateLabel: "Sun · 4:15 PM",
    receiptNumber: "#ST-2814",
    currency: "৳",
    vatRate: 5,
    serviceChargeRate: 0,
    tipRate: 0,
    items: [
      {
        id: "cs-latte",
        name: "Iced Caramel Latte",
        quantity: 3,
        unitPrice: 260,
      },
      {
        id: "cs-pourover",
        name: "Ethiopian Pour-Over",
        quantity: 1,
        unitPrice: 240,
      },
      {
        id: "cs-croissant",
        name: "Almond Butter Croissant",
        quantity: 2,
        unitPrice: 160,
      },
      {
        id: "cs-brownie",
        name: "Dark Fudge Brownie",
        quantity: 1,
        unitPrice: 150,
      },
      {
        id: "cs-water",
        name: "Still Mineral Water",
        quantity: 2,
        unitPrice: 55,
      },
    ],
  },
  {
    id: "late-night-pizza",
    title: "Late Night Pizza",
    venue: "Crust & Ember · Gulshan 2",
    dateLabel: "Sat · 11:28 PM",
    receiptNumber: "#ST-5107",
    currency: "৳",
    vatRate: 15,
    serviceChargeRate: 0,
    tipRate: 0,
    items: [
      {
        id: "lp-pepperoni",
        name: '14" Pepperoni & Hot Honey',
        quantity: 1,
        unitPrice: 980,
      },
      {
        id: "lp-bianca",
        name: '12" Four Cheese Bianca',
        quantity: 1,
        unitPrice: 760,
      },
      {
        id: "lp-knots",
        name: "Cheesy Garlic Knots",
        quantity: 1,
        unitPrice: 240,
      },
      {
        id: "lp-cola",
        name: "Chilled Cola Can",
        quantity: 3,
        unitPrice: 50,
      },
    ],
  },
];

export function createInitialReceiptStates(
  receipts: Receipt[] = PRESET_RECEIPTS
): Record<string, ReceiptConfigState> {
  const states: Record<string, ReceiptConfigState> = {};
  for (const receipt of receipts) {
    states[receipt.id] = {
      assignments: {},
      vatRate: receipt.vatRate,
      serviceChargeRate: receipt.serviceChargeRate,
      tipRate: receipt.tipRate,
      feeSplitMode: "proportional",
      paidFriendIds: [],
    };
  }
  return states;
}

export function createInitialSnapshot(): SplitSnapshot {
  return {
    activeReceiptId: PRESET_RECEIPTS[0].id,
    activeFriendIds: [...DEFAULT_ACTIVE_FRIEND_IDS],
    contacts: DEFAULT_CONTACTS.map((c) => ({ ...c })),
    receiptStates: createInitialReceiptStates(PRESET_RECEIPTS),
  };
}
