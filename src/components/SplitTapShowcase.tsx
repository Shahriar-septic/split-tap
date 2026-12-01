"use client";

import React from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ScannerStage } from "@/components/ScannerStage";
import { SettlementDeck } from "@/components/SettlementDeck";
import { SplitCanvas } from "@/components/SplitCanvas";
import { useSplitStore } from "@/store/useSplitStore";

export function SplitTapShowcase() {
  const { state } = useSplitStore();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {state.activeStage === 1 ? (
            <motion.div
              key="stage-scanner"
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.22, ease: "easeOut" },
              }}
              exit={{
                opacity: 0,
                scale: 0.985,
                transition: { duration: 0.16, ease: "easeIn" },
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <ScannerStage />
            </motion.div>
          ) : state.activeStage === 2 || state.activeStage === 3 ? (
            <motion.div
              key="stage-split-canvas"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.16 } }}
              exit={{ opacity: 0, transition: { duration: 0.14 } }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <SplitCanvas animatePrintOnMount />
            </motion.div>
          ) : (
            <motion.div
              key="stage-settlement-deck"
              initial={{ opacity: 0, y: 18 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { type: "spring", stiffness: 280, damping: 28 },
              }}
              exit={{ opacity: 0, transition: { duration: 0.14 } }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <SettlementDeck />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
