"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "./use-media-query";
import { STAGE_SIZE, WIDE_STAGE_QUERY, type StageVariant } from "./stage-size";

interface Size {
  width: number;
  height: number;
}

const placement = (fit: "width" | "contain", box: Size, stage: Size) => {
  const scale =
    fit === "width"
      ? box.width / stage.width
      : Math.min(box.width / stage.width, box.height / stage.height);
  const left = fit === "width" ? 0 : (box.width - stage.width * scale) / 2;
  const top = fit === "width" ? 0 : (box.height - stage.height * scale) / 2;
  return { scale, left, top };
};

export function SimulationViewport({
  fit,
  className,
  children,
}: {
  fit: "width" | "contain";
  className?: string;
  children: (variant: StageVariant) => ReactNode;
}) {
  const variant: StageVariant = useMediaQuery(WIDE_STAGE_QUERY, true) ? "wide" : "compact";
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<Size>({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const measure = () =>
      setBox({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const stage = STAGE_SIZE[variant];
  const measured = box.width > 0 && box.height > 0;
  const { scale, left, top } = measured
    ? placement(fit, box, stage)
    : { scale: 1, left: 0, top: 0 };

  return (
    <div
      ref={boxRef}
      className={cn(
        "relative w-full",
        fit === "width" && "aspect-[380/720] sm:aspect-[1200/720]",
        className,
      )}
    >
      <div
        className="absolute origin-top-left"
        style={{
          width: stage.width,
          height: stage.height,
          left,
          top,
          transform: `scale(${scale})`,
          visibility: measured ? "visible" : "hidden",
        }}
      >
        {children(variant)}
      </div>
    </div>
  );
}
