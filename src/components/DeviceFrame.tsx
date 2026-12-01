"use client";

import React from "react";
import { Wifi } from "lucide-react";

export function DeviceFrame({
  children,
  statusTime,
  screenId,
  fitViewport = false,
  className = "",
}: {
  children: React.ReactNode;
  statusTime: string;
  screenId?: string;
  fitViewport?: boolean;
  className?: string;
}) {
  const desktopSizeClass = fitViewport
    ? "md:w-[390px] md:h-[min(844px,calc(100dvh-5.75rem))] md:min-h-[540px]"
    : "md:w-[390px] md:h-[844px]";

  return (
    <div
      className={`h-full w-full ${desktopSizeClass} md:shrink-0 md:rounded-[48px] md:bg-[#141418] md:p-[10px] md:border md:border-[#2C2C33] md:shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] device-bezel ${className}`}
    >
      <div
        id={screenId}
        className="mobile-safe-shell relative flex flex-col h-full w-full overflow-hidden bg-[#0B0B0D] md:rounded-[38px] md:border md:border-[#050507]"
      >
        {/* Desktop Device Status Bar (hidden on real mobile screens) */}
        <header
          aria-label="Simulated device status bar"
          className="hidden md:flex items-center justify-between px-7 pt-3.5 pb-2 shrink-0 select-none bg-[#0B0B0D] text-[#F6F5F0]"
        >
          <span className="font-sans text-[0.8125rem] font-semibold tracking-tight tabular-nums">
            {statusTime}
          </span>

          {/* Dynamic Island */}
          <div
            aria-hidden="true"
            className="w-[96px] h-[24px] rounded-full bg-[#050507] border border-[#1E1E24] flex items-center justify-end pr-2.5"
          >
            <span className="w-2 h-2 rounded-full bg-[#191A22] border border-[#272935]" />
          </div>

          {/* Minimal Monochrome Signal / Wi-Fi / Battery */}
          <div
            aria-hidden="true"
            className="flex items-center gap-1.5 text-[#F6F5F0]"
          >
            <svg
              width="15"
              height="11"
              viewBox="0 0 15 11"
              fill="currentColor"
              className="opacity-90"
            >
              <rect x="0" y="7" width="2.5" height="4" rx="0.6" />
              <rect x="4" y="5" width="2.5" height="6" rx="0.6" />
              <rect x="8" y="2.5" width="2.5" height="8.5" rx="0.6" />
              <rect x="12" y="0" width="2.5" height="11" rx="0.6" />
            </svg>
            <Wifi className="w-3.5 h-3.5 opacity-90" strokeWidth={2.2} />
            <div className="flex items-center gap-0.5">
              <div className="w-[20px] h-[10px] rounded-[3px] border border-white/45 p-[1.5px] flex items-center">
                <div className="w-full h-full rounded-[1px] bg-[#F6F5F0]" />
              </div>
              <div className="w-[1.5px] h-[4px] rounded-r-sm bg-white/45" />
            </div>
          </div>
        </header>

        {/* Main App Content Viewport */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {children}
        </div>

        {/* Subtle Home Indicator Bar on Desktop Device Frame */}
        <div
          aria-hidden="true"
          className="hidden md:flex justify-center pb-2 pt-1.5 shrink-0 bg-[#0B0B0D]"
        >
          <div className="w-32 h-1 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}
