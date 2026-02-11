"use client";

const smallParticles = [
  { x: "12%", y: "20%", size: 3, delay: 0, dur: 25, glow: false },
  { x: "28%", y: "45%", size: 2, delay: 3, dur: 30, glow: false },
  { x: "65%", y: "15%", size: 3.5, delay: 7, dur: 22, glow: true },
  { x: "80%", y: "60%", size: 2, delay: 1, dur: 35, glow: false },
  { x: "45%", y: "70%", size: 3, delay: 12, dur: 28, glow: false },
  { x: "90%", y: "30%", size: 2, delay: 5, dur: 32, glow: false },
  { x: "20%", y: "80%", size: 3, delay: 8, dur: 26, glow: true },
  { x: "55%", y: "35%", size: 2, delay: 15, dur: 40, glow: false },
  { x: "75%", y: "85%", size: 3.5, delay: 2, dur: 24, glow: false },
  { x: "35%", y: "55%", size: 2, delay: 10, dur: 33, glow: true },
  { x: "8%", y: "50%", size: 3, delay: 6, dur: 29, glow: false },
  { x: "50%", y: "10%", size: 2, delay: 18, dur: 38, glow: false },
  { x: "70%", y: "45%", size: 3, delay: 4, dur: 27, glow: false },
  { x: "15%", y: "65%", size: 2, delay: 14, dur: 31, glow: false },
  { x: "85%", y: "75%", size: 3, delay: 9, dur: 23, glow: true },
  { x: "42%", y: "25%", size: 2, delay: 20, dur: 36, glow: false },
  { x: "60%", y: "90%", size: 2.5, delay: 11, dur: 34, glow: false },
  { x: "5%", y: "35%", size: 3, delay: 16, dur: 29, glow: false },
  { x: "95%", y: "50%", size: 2, delay: 7, dur: 37, glow: false },
  { x: "38%", y: "8%", size: 2.5, delay: 22, dur: 31, glow: true },
];

const largeParticles = [
  { x: "25%", y: "30%", size: 5, delay: 0, dur: 45 },
  { x: "70%", y: "55%", size: 6, delay: 8, dur: 50 },
  { x: "50%", y: "75%", size: 5, delay: 15, dur: 42 },
  { x: "15%", y: "45%", size: 4, delay: 20, dur: 48 },
  { x: "85%", y: "20%", size: 5, delay: 12, dur: 44 },
];

export function AtmosphericBackground() {
  return (
    <>
      {/* Diagonal grid texture with shimmer */}
      <div
        className="fixed inset-0 pointer-events-none z-[5] dark:hidden"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, transparent, transparent 38px, rgba(0,0,0,0.04) 38px, rgba(0,0,0,0.04) 40px), repeating-linear-gradient(-45deg, transparent, transparent 38px, rgba(0,0,0,0.04) 38px, rgba(0,0,0,0.04) 40px)",
          maskImage:
            "radial-gradient(ellipse 60% 60% at 50% 50%, black 0%, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 60% 60% at 50% 50%, black 0%, transparent 70%)",
          maskSize: "200% 200%",
          WebkitMaskSize: "200% 200%",
          animation: "grid-shimmer 12s ease-in-out infinite",
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-[5] hidden dark:block"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, transparent, transparent 38px, rgba(255,255,255,0.06) 38px, rgba(255,255,255,0.06) 40px), repeating-linear-gradient(-45deg, transparent, transparent 38px, rgba(255,255,255,0.06) 38px, rgba(255,255,255,0.06) 40px)",
          maskImage:
            "radial-gradient(ellipse 60% 60% at 50% 50%, black 0%, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 60% 60% at 50% 50%, black 0%, transparent 70%)",
          maskSize: "200% 200%",
          WebkitMaskSize: "200% 200%",
          animation: "grid-shimmer 12s ease-in-out infinite",
        }}
      />

      {/* Floating particles */}
      <div className="fixed inset-0 pointer-events-none z-[4] overflow-hidden [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_75%)]">
        {smallParticles.map((p, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              backgroundColor: `hsl(var(--particle-color) / ${p.glow ? 0.35 : 0.2})`,
              boxShadow: p.glow
                ? `0 0 ${p.size * 4}px hsl(var(--particle-color) / 0.3)`
                : "none",
              animation: `${i % 2 === 0 ? "particle-drift" : "particle-drift-reverse"} ${p.dur}s ${p.delay}s infinite ease-in-out`,
            }}
          />
        ))}
        {largeParticles.map((p, i) => (
          <div
            key={`lg-${i}`}
            className="absolute rounded-full"
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              backgroundColor: `hsl(var(--particle-color) / 0.15)`,
              boxShadow: `0 0 ${p.size * 6}px hsl(var(--particle-color) / 0.2)`,
              animation: `particle-float ${p.dur}s ${p.delay}s infinite ease-in-out`,
            }}
          />
        ))}
      </div>

      {/* Noise grain */}
      <div className="fixed inset-0 pointer-events-none z-[6] opacity-[0.02] bg-[url('data:image/svg+xml,%3Csvg%20viewBox%3D%220%200%20512%20512%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.7%22%20numOctaves%3D%224%22%20stitchTiles%3D%22stitch%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E')]" />
    </>
  );
}
