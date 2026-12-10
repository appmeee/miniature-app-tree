import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Chapter } from "./types";

export function ChapterRail({
  chapters,
  currentIndex,
  progress,
  onSelect,
}: {
  chapters: readonly Chapter[];
  currentIndex: number;
  progress: number;
  onSelect: (index: number) => void;
}) {
  return (
    <ol aria-label="Chapters" className="grid grid-cols-6 gap-2 sm:gap-3">
      {chapters.map((chapter, index) => {
        const fill = index < currentIndex ? 1 : index === currentIndex ? progress : 0;
        const current = index === currentIndex;
        return (
          <li key={chapter.id} className="min-w-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onSelect(index)}
              aria-current={current ? "step" : undefined}
              className="group flex h-auto w-full flex-col items-stretch justify-start gap-2 whitespace-normal px-1.5 pb-1.5 pt-2 text-left"
            >
              <span
                data-chapter-progress
                aria-hidden="true"
                className="relative block h-1 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800"
              >
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
                  style={{ width: `${Math.round(fill * 1000) / 10}%` }}
                />
              </span>
              <span
                className={cn(
                  "sr-only text-[13px] font-medium transition-colors sm:not-sr-only sm:truncate",
                  current ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {chapter.title}
              </span>
            </Button>
          </li>
        );
      })}
    </ol>
  );
}
