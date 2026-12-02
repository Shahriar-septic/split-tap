"use client";

import React, { useEffect, useRef, useState } from "react";
import { LayoutGrid, RotateCcw } from "lucide-react";
import { DeviceFrame } from "@/components/DeviceFrame";
import { ShowcaseBoardView } from "@/components/ShowcaseBoardView";
import { useSplitStore } from "@/store/useSplitStore";
import type { ShowcaseStage } from "@/types/split";

const STAGES: { stage: ShowcaseStage; label: string }[] = [
  { stage: 1, label: "Setup" },
  { stage: 2, label: "Split" },
  { stage: 3, label: "Fees" },
  { stage: 4, label: "Settle" },
];

function formatClock(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const h12 = hours % 12 || 12;
  return `${h12}:${minutes}`;
}

export function ViewportShell({ children }: { children: React.ReactNode }) {
  const { state, setStage, resetDemo } = useSplitStore();
  const { activeStage } = state;
  const [statusTime, setStatusTime] = useState<string>("9:41");
  const [isBoardView, setIsBoardView] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string>("");
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncTime = () => setStatusTime(formatClock(new Date()));
    syncTime();
    const id = window.setInterval(syncTime, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Roving tabindex fallback for role="toolbar" when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || "focusGroup" in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>("button"));

    const items = getItems();
    items.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLButtonElement)) return;
      const currentItems = getItems();
      if (!currentItems.includes(target)) return;
      currentItems.forEach((btn) => {
        btn.tabIndex = btn === target ? 0 : -1;
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const currentItems = getItems();
      const activeEl = document.activeElement;
      if (!(activeEl instanceof HTMLButtonElement)) return;
      const idx = currentItems.indexOf(activeEl);
      if (idx === -1) return;

      const isRtl = getComputedStyle(bar).direction === "rtl";
      let nextIdx: number | null = null;

      if (e.key === "ArrowRight") {
        nextIdx =
          (idx + (isRtl ? -1 : 1) + currentItems.length) %
          currentItems.length;
      } else if (e.key === "ArrowLeft") {
        nextIdx =
          (idx + (isRtl ? 1 : -1) + currentItems.length) %
          currentItems.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = currentItems.length - 1;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        currentItems.forEach((btn, i) => {
          btn.tabIndex = i === nextIdx ? 0 : -1;
        });
        currentItems[nextIdx].focus();
      }
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleResetDemo = () => {
    resetDemo();
    setIsBoardView(false);
    setAnnouncement("Demo reset to initial state, Stage 1.");
  };

  const handleSelectStage = (stage: ShowcaseStage, label: string) => {
    setIsBoardView(false);
    setStage(stage);
    setAnnouncement(`Switched to Stage ${stage}: ${label}.`);
  };

  const handleToggleBoardView = () => {
    setIsBoardView((prev) => {
      const next = !prev;
      setAnnouncement(
        next
          ? "Enabled 4-Screen Board View."
          : "Returned to single mobile frame view."
      );
      return next;
    });
  };

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden md:h-auto md:min-h-[100dvh] md:overflow-y-auto md:flex md:flex-col md:items-center ${
        isBoardView
          ? "md:justify-start md:bg-[#0B0B0D] md:py-5"
          : "md:justify-center md:px-6 md:py-5"
      }`}
    >
      {/* Unobtrusive external grading & presentation toolbar (desktop md+ only) */}
      <div className="hidden md:flex flex-col items-center mb-3.5 px-4">
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Showcase grading controls"
          aria-controls="splittap-device-screen"
          {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
          className="chrome-toolbar inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#26262C] bg-[#131317]/90 px-2.5 py-1.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <button
            type="button"
            onClick={handleResetDemo}
            className="chrome-control inline-flex items-center gap-1.5 min-h-8 px-3 rounded-full text-[0.75rem] font-medium text-[#E5E4DF] hover:bg-[#232329] active:scale-[0.98] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#9E9EA6]" aria-hidden="true" />
            <span>Reset Demo</span>
          </button>

          <span
            role="separator"
            aria-orientation="vertical"
            className="h-4 border-l border-[#2B2B32]"
          />

          <div
            role="group"
            aria-label="Stage Switcher (1-4)"
            className="inline-flex items-center gap-1"
          >
            <span className="px-1.5 text-[0.6875rem] font-medium tracking-wide text-[#9E9EA6] select-none">
              Stage Switcher
            </span>
            {STAGES.map(({ stage, label }) => {
              const isActive = !isBoardView && activeStage === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`Stage ${stage}: ${label}`}
                  title={`Stage ${stage}: ${label}`}
                  onClick={() => handleSelectStage(stage, label)}
                  className={`chrome-control min-h-8 min-w-8 px-2.5 rounded-full font-mono text-[0.75rem] font-medium tabular-nums transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#F6F5F0] text-[#111113]"
                      : "text-[#B5B5BD] hover:bg-[#232329] hover:text-[#F6F5F0]"
                  }`}
                >
                  {stage}
                </button>
              );
            })}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className="h-4 border-l border-[#2B2B32]"
          />

          <button
            type="button"
            aria-pressed={isBoardView}
            onClick={handleToggleBoardView}
            className={`chrome-control inline-flex items-center gap-1.5 min-h-8 px-3 rounded-full text-[0.75rem] font-medium transition-colors cursor-pointer ${
              isBoardView
                ? "bg-[#F6F5F0] text-[#111113]"
                : "text-[#E5E4DF] hover:bg-[#232329]"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>4-Screen Board View</span>
          </button>
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>

      {/* Desktop 4-Screen Presentation Board OR Single Mobile Shell */}
      {isBoardView ? (
        <>
          <main className="hidden md:block w-full">
            <ShowcaseBoardView statusTime={statusTime} />
          </main>
          <div className="md:hidden h-full w-full">
            <DeviceFrame
              statusTime={statusTime}
              screenId="splittap-device-screen"
              fitViewport
            >
              <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {children}
              </main>
            </DeviceFrame>
          </div>
        </>
      ) : (
        <div className="h-full w-full md:h-auto md:w-auto flex flex-col items-center">
          <DeviceFrame
            statusTime={statusTime}
            screenId="splittap-device-screen"
            fitViewport
          >
            <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {children}
            </main>
          </DeviceFrame>
          <p className="hidden md:block mt-2.5 font-mono text-[0.6875rem] tracking-wide text-[#9E9EA6]">
            SplitTap · Website Owner:{" "}
            <span className="text-[#F6F5F0] font-semibold">Oishee</span>
          </p>
        </div>
      )}
    </div>
  );
}
