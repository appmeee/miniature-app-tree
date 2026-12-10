"use client";

import { useMemo, useRef, type MouseEvent } from "react";
import { MotionConfig } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
  CuteMaximize2Icon,
  CutePauseIcon,
  CutePlayIcon,
} from "@/components/icons/cute-icons";
import { SimStage } from "./sim-stage";
import { SimulationViewport } from "./simulation-viewport";
import { stateAt, totalDurationMs } from "./timeline";
import { useChapterStepper } from "./use-chapter-stepper";
import { useSimulationClock } from "./use-simulation-clock";

const controlClass =
  "h-7 w-7 rounded-md text-muted-foreground hover:bg-neutral-200/70 hover:text-foreground dark:hover:bg-neutral-800";

export function ProductSimulation({
  suspended,
  onExpand,
}: {
  suspended: boolean;
  onExpand: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const windowRef = useRef<HTMLDivElement | null>(null);
  const clock = useSimulationClock({
    durationMs: totalDurationMs,
    active: !suspended,
    targetRef: windowRef,
  });
  const stepper = useChapterStepper(clock);
  const state = useMemo(() => stateAt(stepper.displayMs), [stepper.displayMs]);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={windowRef} className="relative">
        <div aria-hidden="true" inert data-simulation-window>
          <SimulationViewport fit="width">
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
        <div className="absolute right-2 top-[5px] flex items-center gap-0.5 sm:right-3">
          {clock.reducedMotion && (
            <>
              <Button variant="ghost" size="icon" aria-label="Previous chapter" className={controlClass} onClick={stepper.previous}>
                <CuteChevronLeftIcon className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Next chapter" className={controlClass} onClick={stepper.next}>
                <CuteChevronRightIcon className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={clock.playing ? "Pause the simulation" : "Play the simulation"}
            className={controlClass}
            onClick={clock.toggle}
          >
            {clock.playing ? <CutePauseIcon className="h-4 w-4" /> : <CutePlayIcon className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Watch it work full screen"
            className={controlClass}
            onClick={onExpand}
          >
            <CuteMaximize2Icon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </MotionConfig>
  );
}
