"use client";

import { useMemo, useRef, type KeyboardEvent, type RefObject } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
  CutePauseIcon,
  CutePlayIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";
import { ChapterRail } from "./chapter-rail";
import { SimStage } from "./sim-stage";
import { SimulationViewport } from "./simulation-viewport";
import { chapters, stateAt, totalDurationMs } from "./timeline";
import { useChapterStepper } from "./use-chapter-stepper";
import { useSimulationClock } from "./use-simulation-clock";

function SimulationPlayer({
  onClose,
  returnFocusRef,
}: {
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const clock = useSimulationClock({ durationMs: totalDurationMs });
  const stepper = useChapterStepper(clock);
  const state = useMemo(() => stateAt(stepper.displayMs), [stepper.displayMs]);
  const playRef = useRef<HTMLButtonElement | null>(null);
  const chapter = chapters[stepper.currentIndex];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepper.next();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepper.previous();
      return;
    }
    if (event.key !== " ") return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    clock.toggle();
  };

  return (
    <DialogContent
      hideCloseButton
      onKeyDown={onKeyDown}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        playRef.current?.focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        returnFocusRef.current?.focus();
      }}
      className="inset-0 left-0 top-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-background p-0 shadow-none backdrop-blur-none data-[state=open]:animate-none sm:rounded-none"
    >
      <MotionConfig reducedMotion="user">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex h-full min-h-0 flex-col"
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-8">
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold">Watch it work</DialogTitle>
              <DialogDescription className="sr-only">
                A scripted simulation of AppMeee in six chapters. Use the left and right arrow keys
                to change chapter and space to pause or play.
              </DialogDescription>
            </div>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
              <CuteXIcon className="h-5 w-5" />
            </Button>
          </div>
          <div className="relative min-h-0 flex-1 px-4 sm:px-8">
            <div aria-hidden="true" inert data-simulation-window className="h-full">
              <SimulationViewport fit="contain" className="h-full">
                {(variant) => (
                  <SimStage
                    state={state}
                    variant={variant}
                    showPointer={!clock.reducedMotion}
                    live={clock.playing && !clock.reducedMotion}
                  />
                )}
              </SimulationViewport>
            </div>
          </div>
          <div className="shrink-0 px-4 pb-5 pt-4 sm:px-8">
            <p className="mb-2 text-sm font-medium sm:hidden">{chapter.title}</p>
            <ChapterRail
              chapters={chapters}
              currentIndex={stepper.currentIndex}
              progress={stepper.still ? 1 : state.chapterProgress}
              onSelect={stepper.goTo}
            />
            <div className="mt-3 flex items-center justify-center gap-2">
              <Button variant="ghost" size="icon" aria-label="Previous chapter" onClick={stepper.previous}>
                <CuteChevronLeftIcon className="h-5 w-5" />
              </Button>
              <Button
                ref={playRef}
                variant="ghost"
                size="icon"
                aria-label={clock.playing ? "Pause" : "Play"}
                onClick={clock.toggle}
              >
                {clock.playing ? <CutePauseIcon className="h-5 w-5" /> : <CutePlayIcon className="h-5 w-5" />}
              </Button>
              <Button variant="ghost" size="icon" aria-label="Next chapter" onClick={stepper.next}>
                <CuteChevronRightIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </motion.div>
      </MotionConfig>
    </DialogContent>
  );
}

export function SimulationDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <SimulationPlayer onClose={() => onOpenChange(false)} returnFocusRef={returnFocusRef} />}
    </Dialog>
  );
}
