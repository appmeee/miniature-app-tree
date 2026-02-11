"use client";

/**
 * Email Reader Keyboard Hints
 *
 * Bottom bar showing available keyboard shortcuts contextually.
 */

interface HintProps {
  keys: string[];
  action: string;
}

function Hint({ keys, action }: HintProps) {
  return (
    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-white/30">
      <div className="flex gap-0.5">
        {keys.map((key, i) => (
          <kbd
            key={i}
            className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-white/50 font-mono text-[10px]"
          >
            {key}
          </kbd>
        ))}
      </div>
      <span>{action}</span>
    </div>
  );
}

interface KeyboardHintsProps {
  isReading: boolean;
}

export function KeyboardHints({ isReading }: KeyboardHintsProps) {
  return (
    <div className="absolute bottom-0 left-0 right-0 h-12 px-6 flex items-center justify-center gap-6 border-t border-gray-200 dark:border-white/5 bg-gray-100/90 dark:bg-background/90 backdrop-blur-sm">
      <Hint keys={["j", "k"]} action="navigate" />
      <Hint keys={["Enter"]} action={isReading ? "open" : "read"} />
      {isReading && (
        <>
          <Hint keys={["Esc"]} action="back" />
          <div className="w-px h-4 bg-gray-300 dark:bg-white/10" />
          <Hint keys={["r"]} action="reply" />
          <Hint keys={["a"]} action="reply all" />
          <Hint keys={["f"]} action="forward" />
        </>
      )}
      <div className="w-px h-4 bg-gray-300 dark:bg-white/10" />
      <Hint keys={["e"]} action="archive" />
      <Hint keys={["s"]} action="star" />
      <Hint keys={["/"]} action="commands" />
    </div>
  );
}
