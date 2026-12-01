"use client";

import React, { useId } from "react";

interface SerratedEdgeProps {
  position: "top" | "bottom";
  className?: string;
}

export function SerratedEdge({ position, className = "" }: SerratedEdgeProps) {
  const uid = useId().replace(/:/g, "");
  const patternId = `receipt-teeth-${position}-${uid}`;
  const pathData =
    position === "top" ? "M 0 8 L 6 0 L 12 8 Z" : "M 0 0 L 6 8 L 12 0 Z";

  return (
    <svg
      aria-hidden="true"
      className={`block w-full h-2 shrink-0 select-none ${className}`}
    >
      <defs>
        <pattern
          id={patternId}
          width="12"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <path d={pathData} fill="#F6F5F0" />
        </pattern>
      </defs>
      <rect width="100%" height="8" fill={`url(#${patternId})`} />
    </svg>
  );
}

interface ReceiptPaperProps {
  children: React.ReactNode;
  className?: string;
}

export function ReceiptPaper({ children, className = "" }: ReceiptPaperProps) {
  return (
    <div className={`flex flex-col min-h-0 w-full ${className}`}>
      <SerratedEdge position="top" />
      <div className="receipt-surface flex-1 min-h-0 flex flex-col border-x border-[#E4E2DA]/60 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)]">
        {children}
      </div>
      <SerratedEdge position="bottom" />
    </div>
  );
}
