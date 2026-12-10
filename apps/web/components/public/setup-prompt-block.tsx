"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CuteCheckIcon, CuteCopyIcon } from "@/components/icons/cute-icons";

type CopyState = "idle" | "copied" | "failed";

const statusText: Record<CopyState, string> = {
  idle: "",
  copied: "Prompt copied",
  failed: "Could not copy. Select the text in the box and copy it.",
};

export function SetupPromptBlock({ prompt }: { prompt: string }) {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-base font-semibold text-foreground">The prompt</h2>
        <div className="flex items-center gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {statusText[copyState]}
          </p>
          <Button variant="brand" onClick={copyPrompt}>
            {copyState === "copied" ? (
              <CuteCheckIcon className="w-4 h-4 mr-2" />
            ) : (
              <CuteCopyIcon className="w-4 h-4 mr-2" />
            )}
            Copy prompt
          </Button>
        </div>
      </div>
      <pre
        aria-label="Setup prompt"
        tabIndex={0}
        className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-sm leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {prompt}
      </pre>
    </div>
  );
}
