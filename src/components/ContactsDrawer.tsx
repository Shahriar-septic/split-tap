"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { Check, GripHorizontal, Plus, Search, UserPlus, X } from "lucide-react";
import { DEFAULT_CONTACTS } from "@/data/presets";
import { getAvatarContrastInk, useSplitStore } from "@/store/useSplitStore";
import type { Contact } from "@/types/split";

const DEFAULT_CONTACT_ID_SET = new Set(DEFAULT_CONTACTS.map((c) => c.id));

export interface ContactsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  dockRef: React.RefObject<HTMLDivElement | null>;
  onDockDropHoverChange: (hovered: boolean) => void;
  onItemDropHoverChange: (itemId: string | null) => void;
  onContactSeatedNotice: (message: string) => void;
}

type HitResult =
  | { kind: "dock" }
  | { kind: "item"; itemId: string }
  | { kind: "none" };

export function ContactsDrawer({
  isOpen,
  onClose,
  dockRef,
  onDockDropHoverChange,
  onItemDropHoverChange,
  onContactSeatedNotice,
}: ContactsDrawerProps) {
  const {
    state,
    summary,
    addFriend,
    createFriend,
    seatFriendAndAssignItem,
  } = useSplitStore();

  const searchId = useId();
  const newNameId = useId();
  const newHandleId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newHandle, setNewHandle] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const lastHitRef = useRef<string>("none");

  const activeSet = useMemo(
    () => new Set(state.present.activeFriendIds),
    [state.present.activeFriendIds]
  );

  // Close drawer on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = state.present.contacts.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.paymentHandle.toLowerCase().includes(q)
      );
    });

    // Show available contacts first (newest custom contacts prioritized at top), then seated
    return [...list].sort((a, b) => {
      const aSeated = activeSet.has(a.id) ? 1 : 0;
      const bSeated = activeSet.has(b.id) ? 1 : 0;
      if (aSeated !== bSeated) return aSeated - bSeated;
      const aDefault = DEFAULT_CONTACT_ID_SET.has(a.id) ? 1 : 0;
      const bDefault = DEFAULT_CONTACT_ID_SET.has(b.id) ? 1 : 0;
      if (aDefault !== bDefault) return aDefault - bDefault;
      return 0;
    });
  }, [state.present.contacts, query, activeSet]);

  const evaluateHitTarget = (point: { x: number; y: number }): HitResult => {
    const cx = point.x - window.scrollX;
    const cy = point.y - window.scrollY;

    const dockEl = dockRef.current;
    if (dockEl) {
      const r = dockEl.getBoundingClientRect();
      if (
        cx >= r.left - 8 &&
        cx <= r.right + 8 &&
        cy >= r.top - 18 &&
        cy <= r.bottom + 18
      ) {
        return { kind: "dock" };
      }
    }

    // Only allow dropping onto receipt items inside this canvas above the drawer sheet
    const drawerTop = drawerRef.current?.getBoundingClientRect().top ?? Infinity;
    if (cy < drawerTop) {
      const scopeRoot =
        drawerRef.current?.closest('[data-split-canvas="true"]') ?? document;
      const itemNodes = scopeRoot.querySelectorAll<HTMLElement>(
        "[data-receipt-item-id]"
      );
      for (const node of itemNodes) {
        const r = node.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
          const itemId = node.dataset.receiptItemId;
          if (itemId) {
            return { kind: "item", itemId };
          }
        }
      }
    }

    return { kind: "none" };
  };

  const syncHoverFromHit = (hit: HitResult) => {
    const key =
      hit.kind === "dock"
        ? "dock"
        : hit.kind === "item"
          ? `item:${hit.itemId}`
          : "none";
    if (lastHitRef.current === key) return;
    lastHitRef.current = key;

    if (hit.kind === "dock") {
      onDockDropHoverChange(true);
      onItemDropHoverChange(null);
    } else if (hit.kind === "item") {
      onDockDropHoverChange(false);
      onItemDropHoverChange(hit.itemId);
    } else {
      onDockDropHoverChange(false);
      onItemDropHoverChange(null);
    }
  };

  const clearHover = () => {
    if (lastHitRef.current === "none") return;
    lastHitRef.current = "none";
    onDockDropHoverChange(false);
    onItemDropHoverChange(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    createFriend(trimmed, newHandle.trim() || undefined, false);
    onContactSeatedNotice(`Added ${trimmed} to Contacts. Drag or tap to seat.`);
    setNewName("");
    setNewHandle("");
    setShowCreateForm(false);
    setQuery("");
  };

  const handleTapContact = (contact: Contact) => {
    if (activeSet.has(contact.id)) return;
    addFriend(contact.id);
    onContactSeatedNotice(`${contact.shortName} joined the table.`);
  };

  const handleDropToDock = (contact: Contact) => {
    if (!activeSet.has(contact.id)) {
      addFriend(contact.id);
      onContactSeatedNotice(`${contact.shortName} seated in dock.`);
    }
  };

  const handleDropToItem = (contact: Contact, itemId: string) => {
    seatFriendAndAssignItem(contact.id, itemId);
    const item = summary.receipt.items.find((it) => it.id === itemId);
    onContactSeatedNotice(
      item
        ? `${contact.shortName} seated & assigned ${item.name}.`
        : `${contact.shortName} seated & assigned item.`
    );
  };

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.section
          ref={drawerRef}
          id="splittap-contacts-drawer"
          aria-label="Default contacts drawer"
          initial={{ y: 36, opacity: 0, scale: 0.97 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 28, opacity: 0, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 360, damping: 30 }}
          className="relative z-30 mx-2 mb-1 rounded-2xl border border-white/15 bg-[#16161B]/96 px-2.5 sm:px-3 pt-1.5 sm:pt-2 pb-2 sm:pb-3 text-[#F6F5F0] shadow-[0_-18px_40px_rgba(0,0,0,0.72)] backdrop-blur-xl overflow-visible"
        >
          {/* Grabber & Drawer Header */}
          <div className="flex flex-col items-center mb-1.5">
            <span
              aria-hidden="true"
              className="w-8 h-1 rounded-full bg-white/20 mb-1.5 sm:mb-2"
            />
            <div className="w-full flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[0.8125rem] font-bold tracking-tight text-[#F6F5F0]">
                  Default Contacts
                </h2>
                <p className="text-[0.6875rem] text-[#9E9EA6] tabular-nums [@media(max-height:640px)]:hidden">
                  {summary.activeFriends.length} seated ·{" "}
                  {summary.availableContacts.length} available · Drag to dock or item
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close contacts drawer"
                className="tactile-target w-7 h-7 rounded-full border border-white/15 bg-white/[0.06] text-[#D4D3CE] hover:bg-white/[0.14] hover:text-[#F6F5F0] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Search Bar + Inline "+ New Friend" Trigger */}
          <div className="flex items-center gap-1.5 mb-2">
            <div className="relative flex-1 min-w-0">
              <label htmlFor={searchId} className="sr-only">
                Search contacts
              </label>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9E9EA6]"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search contacts..."
                className="w-full min-h-8 rounded-lg border border-white/15 bg-[#0F0F13] pl-8 pr-7 py-1 text-[1rem] md:text-[0.75rem] text-[#F6F5F0] placeholder:text-[#6E6E73] focus:border-white/40 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#9E9EA6] hover:text-[#F6F5F0] cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              aria-expanded={showCreateForm}
              onClick={() => setShowCreateForm((prev) => !prev)}
              className={`shrink-0 inline-flex items-center gap-1 min-h-8 px-2.5 rounded-lg border text-[0.6875rem] font-semibold transition-colors cursor-pointer ${
                showCreateForm
                  ? "border-[#F6F5F0] bg-[#F6F5F0] text-[#111113]"
                  : "border-white/20 bg-white/[0.08] text-[#F6F5F0] hover:bg-white/[0.14]"
              }`}
            >
              <UserPlus className="w-3 h-3" aria-hidden="true" />
              <span>+ New Friend</span>
            </button>
          </div>

          {/* Inline "+ New Friend" Creator */}
          <AnimatePresence initial={false}>
            {showCreateForm ? (
              <motion.form
                key="create-friend-form"
                onSubmit={handleCreateSubmit}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden mb-2"
              >
                <div className="rounded-xl border border-white/15 bg-[#101014] p-2 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor={newNameId} className="sr-only">
                      New friend name
                    </label>
                    <input
                      id={newNameId}
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Friend name (e.g. Tasnim)"
                      required
                      maxLength={24}
                      className="flex-1 min-w-0 min-h-8 rounded-md border border-white/15 bg-[#18181E] px-2.5 py-1 text-[1rem] md:text-[0.75rem] text-[#F6F5F0] placeholder:text-[#6E6E73] focus:border-white/40 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 inline-flex items-center gap-1 min-h-8 px-3 rounded-md bg-[#F6F5F0] text-[#111113] text-[0.6875rem] font-bold hover:bg-[#E4E2DA] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                  <div>
                    <label htmlFor={newHandleId} className="sr-only">
                      Payment handle (optional)
                    </label>
                    <input
                      id={newHandleId}
                      type="text"
                      value={newHandle}
                      onChange={(e) => setNewHandle(e.target.value)}
                      placeholder="bKash / Nagad handle (optional)"
                      maxLength={32}
                      className="w-full min-h-7 rounded-md border border-white/10 bg-[#18181E] px-2.5 py-1 font-mono text-[1rem] md:text-[0.6875rem] text-[#D4D3CE] placeholder:text-[#6E6E73] focus:border-white/35 focus:outline-none"
                    />
                  </div>
                </div>
              </motion.form>
            ) : null}
          </AnimatePresence>

          {/* Contacts Grid (overflow-visible so dragged pills float freely over Dock & Receipt Items) */}
          {filteredContacts.length === 0 ? (
            <p className="py-4 text-center text-[0.75rem] text-[#9E9EA6]">
              No matching contacts. Try &ldquo;+ New Friend&rdquo; above.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 overflow-visible">
              {filteredContacts.map((contact) => {
                const isSeated = activeSet.has(contact.id);
                return (
                  <DraggableContactPill
                    key={`${contact.id}-${isSeated ? "seated" : "avail"}`}
                    contact={contact}
                    isSeated={isSeated}
                    isDragging={draggingId === contact.id}
                    onDragStart={() => setDraggingId(contact.id)}
                    onDragMove={(_e, info) => {
                      const hit = evaluateHitTarget(info.point);
                      syncHoverFromHit(hit);
                    }}
                    onDragEnd={(_e, info) => {
                      const hit = evaluateHitTarget(info.point);
                      setDraggingId(null);
                      clearHover();
                      if (hit.kind === "dock") {
                        handleDropToDock(contact);
                      } else if (hit.kind === "item") {
                        handleDropToItem(contact, hit.itemId);
                      }
                    }}
                    onTap={() => handleTapContact(contact)}
                  />
                );
              })}
            </div>
          )}
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}

function DraggableContactPill({
  contact,
  isSeated,
  isDragging,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTap,
}: {
  contact: Contact;
  isSeated: boolean;
  isDragging: boolean;
  onDragStart: () => void;
  onDragMove: (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
  onDragEnd: (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
  onTap: () => void;
}) {
  const ink = getAvatarContrastInk(contact.color);
  const didDragRef = useRef(false);

  if (isSeated) {
    return (
      <div
        aria-label={`${contact.name}, already seated`}
        className="flex items-center justify-between gap-1.5 min-h-[38px] sm:min-h-[42px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-1.5 sm:px-2 py-1 sm:py-1.5 opacity-60 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-[0.625rem] font-bold shrink-0"
            style={{ backgroundColor: contact.color, color: ink }}
          >
            {contact.initials}
          </span>
          <div className="min-w-0">
            <span className="block text-[0.75rem] font-semibold text-[#D4D3CE] truncate leading-tight">
              {contact.isSelf ? contact.name : contact.shortName}
            </span>
            <span className="block font-mono text-[0.5625rem] text-[#9E9EA6] truncate leading-tight">
              {contact.isSelf
                ? "Owner · Always in"
                : contact.isPinned
                  ? "Always in"
                  : "Seated"}
            </span>
          </div>
        </div>
        <Check className="w-3.5 h-3.5 text-[#9E9EA6] shrink-0" aria-hidden="true" />
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      drag
      dragSnapToOrigin
      dragElastic={0.18}
      dragMomentum={false}
      whileDrag={{
        scale: 1.08,
        zIndex: 90,
        boxShadow:
          "0 18px 38px -6px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(246, 245, 240, 0.45)",
      }}
      whileTap={{ scale: 0.97 }}
      onDragStart={() => {
        didDragRef.current = true;
        onDragStart();
      }}
      onDrag={onDragMove}
      onDragEnd={(e, info) => {
        onDragEnd(e, info);
        window.requestAnimationFrame(() => {
          didDragRef.current = false;
        });
      }}
      onClick={() => {
        if (didDragRef.current) return;
        onTap();
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`Seat ${contact.name}. Drag to dock or item, or tap to add.`}
      style={{
        touchAction: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
        zIndex: isDragging ? 90 : 1,
      }}
      className={`touch-no-callout relative flex items-center justify-between gap-1.5 min-h-[38px] sm:min-h-[42px] rounded-xl border px-1.5 sm:px-2 py-1 sm:py-1.5 text-left transition-colors ${
        isDragging
          ? "border-[#F6F5F0]/70 bg-[#23232B] cursor-grabbing"
          : "border-white/15 bg-[#1F1F26] hover:border-white/30 hover:bg-[#26262F] cursor-grab"
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-6 h-6 rounded-full flex items-center justify-center text-[0.625rem] font-bold shrink-0"
          style={{ backgroundColor: contact.color, color: ink }}
        >
          {contact.initials}
        </span>
        <div className="min-w-0">
          <span className="block text-[0.75rem] font-semibold text-[#F6F5F0] truncate leading-tight">
            {contact.shortName}
          </span>
          <span className="block font-mono text-[0.5625rem] text-[#9E9EA6] truncate leading-tight">
            {contact.paymentHandle}
          </span>
        </div>
      </div>
      <GripHorizontal
        className="w-3.5 h-3.5 text-[#6E6E73] shrink-0"
        aria-hidden="true"
      />
    </motion.button>
  );
}
