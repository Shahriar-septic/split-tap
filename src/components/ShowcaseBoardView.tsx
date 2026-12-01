"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { DeviceFrame } from "@/components/DeviceFrame";
import { ScannerStage } from "@/components/ScannerStage";
import { SettlementDeck } from "@/components/SettlementDeck";
import { SplitCanvas } from "@/components/SplitCanvas";
import {
  SplitProvider,
  createBoardPresetState,
} from "@/store/useSplitStore";

export function ShowcaseBoardView({ statusTime }: { statusTime: string }) {
  return (
    <section
      aria-label="4-Screen Presentation and Figma Board View"
      role="region"
      tabIndex={0}
      className="w-full bg-[#0B0B0D] overflow-x-auto pb-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6F5F0]"
    >
      <div className="w-max mx-auto px-8 pt-2 space-y-5">
        <div className="flex items-baseline justify-between border-b border-white/[0.1] pb-3">
          <div>
            <h2 className="text-[1rem] font-bold tracking-tight text-[#F6F5F0]">
              SplitTap · 4-Screen Architecture Board
            </h2>
            <p className="text-[0.75rem] text-[#9E9EA6]">
              Flat 390×844 presentation canvas for HCI evaluation and Figma capture
            </p>
          </div>
          <span className="font-mono text-[0.6875rem] text-[#9E9EA6] tabular-nums">
            4 Frames · 390×844 px
          </span>
        </div>

        <MotionConfig reducedMotion="user">
          <div className="flex flex-nowrap items-start gap-7">
            {/* 01 Scan */}
            <div className="flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[0.75rem] font-bold tracking-wider uppercase text-[#F6F5F0] tabular-nums">
                  01 Scan
                </span>
                <span className="text-[0.6875rem] text-[#9E9EA6]">
                  Viewfinder Capture
                </span>
              </div>
              <DeviceFrame statusTime={statusTime}>
                <SplitProvider initialState={createBoardPresetState(1)}>
                  <ScannerStage />
                </SplitProvider>
              </DeviceFrame>
            </div>

            {/* 02 Split + Contacts */}
            <div className="flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[0.75rem] font-bold tracking-wider uppercase text-[#F6F5F0] tabular-nums">
                  02 Split + Contacts
                </span>
                <span className="text-[0.6875rem] text-[#9E9EA6]">
                  Gesture Canvas &amp; Tray
                </span>
              </div>
              <DeviceFrame statusTime={statusTime}>
                <SplitProvider initialState={createBoardPresetState(2)}>
                  <SplitCanvas
                    animatePrintOnMount={false}
                    defaultDrawerOpen
                    initialShowOnboardingHint={false}
                  />
                </SplitProvider>
              </DeviceFrame>
            </div>

            {/* 03 Modifiers */}
            <div className="flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[0.75rem] font-bold tracking-wider uppercase text-[#F6F5F0] tabular-nums">
                  03 Modifiers
                </span>
                <span className="text-[0.6875rem] text-[#9E9EA6]">
                  Tax, Tip &amp; Catch-All
                </span>
              </div>
              <DeviceFrame statusTime={statusTime}>
                <SplitProvider initialState={createBoardPresetState(3)}>
                  <SplitCanvas
                    animatePrintOnMount={false}
                    initialShowOnboardingHint={false}
                    scrollToModifiersOnMount
                  />
                </SplitProvider>
              </DeviceFrame>
            </div>

            {/* 04 Settled Deck */}
            <div className="flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[0.75rem] font-bold tracking-wider uppercase text-[#F6F5F0] tabular-nums">
                  04 Settled Deck
                </span>
                <span className="text-[0.6875rem] text-[#9E9EA6]">
                  Per-Friend Mini-Receipts
                </span>
              </div>
              <DeviceFrame statusTime={statusTime}>
                <SplitProvider initialState={createBoardPresetState(4)}>
                  <SettlementDeck />
                </SplitProvider>
              </DeviceFrame>
            </div>
          </div>
        </MotionConfig>
      </div>
    </section>
  );
}
