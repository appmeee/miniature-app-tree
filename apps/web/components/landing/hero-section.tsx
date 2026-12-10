"use client";

import { useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CuteArrowRightIcon, CutePlayIcon } from "@/components/icons/cute-icons";
import { heroHeadingClass } from "@/components/public/display-heading";
import { ProductSimulation } from "@/components/landing/simulation/product-simulation";
import { SimulationDialog } from "@/components/landing/simulation/simulation-dialog";
import { chapters } from "@/components/landing/simulation/timeline";

const HEADING_ID = "landing-message";

function ChapterList() {
  return (
    <ol aria-label="What the simulation shows" className="sr-only">
      {chapters.map((chapter) => (
        <li key={chapter.id}>
          {chapter.title}. {chapter.summary}
        </li>
      ))}
    </ol>
  );
}

export function HeroSection() {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const openFrom = (event: MouseEvent<HTMLButtonElement>) => {
    openerRef.current = event.currentTarget;
    setOpen(true);
  };

  return (
    <section
      aria-labelledby={HEADING_ID}
      className="relative isolate flex flex-col overflow-hidden pb-14 md:h-[100svh] md:min-h-[660px] md:pb-0"
    >
      <div className="mx-auto w-full max-w-[1200px] px-5 pt-28 sm:px-8 md:pt-[7.25rem] xl:px-0">
        <p className="flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.24em] text-brand-700 dark:text-brand-400">
          <span aria-hidden="true" className="h-px w-8 bg-brand-500" />
          Power. Governed.
        </p>
        <h1 id={HEADING_ID} className={`${heroHeadingClass} mt-4 text-foreground`}>
          <span className="block">All your messages.</span>{" "}
          <span className="block text-brand-600 dark:text-brand-400">Under your rules.</span>
        </h1>
        <div className="mt-6 flex flex-col gap-5 md:mt-7 md:flex-row md:items-center md:justify-between">
          <p className="text-lg text-muted-foreground md:text-xl">
            15+ platforms. One inbox. AI with safety rails.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 px-6 text-base">
              <Link href="/auth/signup">
                Get Started
                <CuteArrowRightIcon className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-6 text-base" onClick={openFrom}>
              <CutePlayIcon className="mr-2 h-4 w-4" />
              Watch it work
            </Button>
          </div>
        </div>
      </div>

      <div className="relative mt-9 min-h-0 flex-1 md:mt-10 md:[mask-image:linear-gradient(to_bottom,black_calc(100%_-_110px),transparent)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-16 -z-10 h-[70%] w-[85%] max-w-[1100px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[110px] dark:bg-brand-500/15"
        />
        <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 xl:px-0">
          <ProductSimulation suspended={open} onExpand={openFrom} />
        </div>
      </div>

      <ChapterList />
      <SimulationDialog open={open} onOpenChange={setOpen} returnFocusRef={openerRef} />
    </section>
  );
}
