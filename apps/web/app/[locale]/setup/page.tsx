import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PublicNav } from "@/components/public/public-nav";
import { PublicFooter } from "@/components/public/public-footer";
import { SetupPromptBlock } from "@/components/public/setup-prompt-block";
import { displayHeadingClass, sectionHeadingClass } from "@/components/public/display-heading";
import { locales } from "@/lib/i18n/config";
import { readSetupPrompt } from "@/lib/setup/setup-prompt";

export const dynamic = "force-static";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  title: "Set up AppMeee with your AI assistant",
  description:
    "AppMeee is open source and runs on your own devices. Copy one prompt into your AI assistant and it sets AppMeee up with you.",
};

const steps = [
  {
    title: "Open your assistant in an empty folder.",
    detail:
      "Use an AI assistant that can run commands on your computer, in your terminal or your code editor.",
  },
  {
    title: "Paste the prompt.",
    detail: "Copy it with the button above and send it to your assistant as your first message.",
  },
  {
    title: "Follow along.",
    detail:
      "It checks your computer first, then asks before it installs or starts anything. Your passwords and keys go into a file on your computer, never into the chat.",
  },
];

const readyItems = [
  "A Mac, a Linux computer, or Windows with WSL 2, with about 10 GB of free space.",
  "Permission to install software on it, such as Docker and Node.js.",
  "For Gmail: a Google account to create your own sign-in client. Your assistant walks you through it.",
  "For AI features: a Gemini or OpenAI API key, or Ollama on your computer. AppMeee works without them.",
];

export default function SetupPage() {
  const prompt = readSetupPrompt();

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <PublicNav />

      <main id="main-content" className="px-4 pt-32 pb-24">
        <div className="mx-auto max-w-3xl">
          <h1 className={`${displayHeadingClass} mb-6`}>Set up AppMeee with your AI assistant</h1>
          <p className="text-lg text-muted-foreground mb-12">
            AppMeee is open source. It runs on your own devices, so your messages stay with you.
            Your AI assistant can set it up with this prompt.
          </p>

          <SetupPromptBlock prompt={prompt} />

          <section aria-labelledby="setup-steps-heading" className="mt-16">
            <h2 id="setup-steps-heading" className={`${sectionHeadingClass} mb-6`}>
              How it works
            </h2>
            <ol aria-labelledby="setup-steps-heading" className="space-y-5">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">{step.title}</p>
                    <p className="text-muted-foreground">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="setup-ready-heading" className="mt-12">
            <h2 id="setup-ready-heading" className="text-xl font-semibold text-foreground mb-4">
              What to have ready
            </h2>
            <ul aria-labelledby="setup-ready-heading" className="list-disc space-y-2 pl-5 text-muted-foreground">
              {readyItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="setup-help-heading"
            className="mt-16 rounded-2xl border border-border bg-card p-8"
          >
            <h2 id="setup-help-heading" className="text-2xl font-semibold text-foreground mb-3">
              Prefer to have it done for you?
            </h2>
            <p className="text-muted-foreground mb-6">
              If the setup does not work on your computer, or you would rather not do it yourself,
              we can set AppMeee up for you as a paid service.
            </p>
            <Button asChild size="lg">
              <Link href="/contact">Contact us</Link>
            </Button>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
