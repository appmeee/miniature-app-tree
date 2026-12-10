import { chapterIndexAt, chapters, stillMsFor } from "./timeline";

export function useChapterStepper(clock: {
  elapsedMs: number;
  playing: boolean;
  reducedMotion: boolean;
  seek: (elapsedMs: number) => void;
}) {
  const currentIndex = chapterIndexAt(clock.elapsedMs);
  const still = clock.reducedMotion && !clock.playing;
  const displayMs = still ? stillMsFor(currentIndex) : clock.elapsedMs;
  const goTo = (index: number) => {
    const wrapped = (index + chapters.length) % chapters.length;
    clock.seek(chapters[wrapped].startMs);
  };
  return {
    currentIndex,
    displayMs,
    still,
    goTo,
    next: () => goTo(currentIndex + 1),
    previous: () => goTo(currentIndex - 1),
  };
}
