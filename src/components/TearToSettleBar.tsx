"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { ArrowRight, Scissors } from "lucide-react";

const THUMB_SIZE = 40;
const TRACK_PADDING = 4;

export interface TearToSettleBarProps {
  onTearComplete: () => void;
  disabled?: boolean;
}

export function TearToSettleBar({
  onTearComplete,
  disabled = false,
}: TearToSettleBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const triggeredRef = useRef(false);

  const [trackWidth, setTrackWidth] = useState(320);
  const [isDragging, setIsDragging] = useState(false);

  const maxTravel = Math.max(120, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  const thumbX = useMotionValue(0);

  const fillWidth = useTransform(
    thumbX,
    [0, maxTravel],
    [THUMB_SIZE + TRACK_PADDING * 2, trackWidth]
  );
  const labelOpacity = useTransform(thumbX, [0, maxTravel * 0.55], [1, 0]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const update = () => {
      if (el.clientWidth > 0) {
        setTrackWidth(el.clientWidth);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const commitTear = () => {
    if (triggeredRef.current || disabled) return;
    triggeredRef.current = true;
    animate(thumbX, maxTravel, {
      type: "spring",
      stiffness: 460,
      damping: 30,
    });
    window.setTimeout(() => {
      onTearComplete();
    }, 110);
  };

  const resetThumb = () => {
    animate(thumbX, 0, {
      type: "spring",
      stiffness: 460,
      damping: 30,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className="px-3 pb-2"
    >
      <div
        ref={trackRef}
        className="relative h-12 w-full rounded-full border border-white/25 bg-[#16161C]/96 p-1 shadow-[0_14px_30px_rgba(0,0,0,0.65)] backdrop-blur-md overflow-hidden select-none"
      >
        {/* Progressive Fill + Shimmer */}
        <motion.div
          aria-hidden="true"
          style={{ width: fillWidth }}
          className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-white/[0.14] overflow-hidden"
        >
          {!prefersReducedMotion ? (
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "200%" }}
              transition={{
                duration: 2.1,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
          ) : null}
        </motion.div>

        {/* Center Instruction Label */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: labelOpacity }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center pl-8 pr-4"
        >
          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-wide text-[#F6F5F0]">
            <span>Slide to Tear &amp; Settle</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </motion.div>

        {/* Draggable Circular Thumb Handle + Keyboard/Click Fallback */}
        <motion.button
          type="button"
          drag={disabled ? false : "x"}
          dragConstraints={{ left: 0, right: maxTravel }}
          dragElastic={0.04}
          dragMomentum={false}
          style={{ x: thumbX, touchAction: "none" }}
          onDragStart={() => {
            setIsDragging(true);
          }}
          onDrag={() => {
            if (!triggeredRef.current && thumbX.get() >= maxTravel * 0.8) {
              commitTear();
            }
          }}
          onDragEnd={() => {
            setIsDragging(false);
            if (triggeredRef.current) return;
            if (thumbX.get() >= maxTravel * 0.8) {
              commitTear();
            } else {
              resetThumb();
            }
          }}
          onClick={() => {
            if (isDragging || triggeredRef.current) return;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              commitTear();
            }
          }}
          whileTap={{ scale: 0.95 }}
          aria-label="Slide to tear and settle receipt. Press Enter or Space to settle."
          className={`relative z-10 w-10 h-10 rounded-full bg-[#F6F5F0] text-[#111113] shadow-[0_4px_14px_rgba(0,0,0,0.45)] flex items-center justify-center transition-shadow ${
            isDragging ? "cursor-grabbing shadow-[0_0_20px_rgba(246,245,240,0.45)]" : "cursor-grab"
          }`}
        >
          <Scissors className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
        </motion.button>
      </div>
    </motion.div>
  );
}
