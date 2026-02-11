"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CuteCrownIcon,
  CuteBuilding2Icon,
  CuteUsersIcon,
  CuteCheckCircleIcon,
  CuteArrowLeftIcon,
  CuteLoaderIcon,
  CuteMailIcon,
  CuteMessageSquareIcon,
} from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";

const teamSizes = [
  { value: "1-10", label: "1-10" },
  { value: "11-50", label: "11-50" },
  { value: "51-200", label: "51-200" },
  { value: "201-500", label: "201-500" },
  { value: "500+", label: "500+" },
];

const interests = [
  { value: "enterprise", label: "Enterprise Plan", icon: CuteCrownIcon },
  { value: "business", label: "Business Plan", icon: CuteBuilding2Icon },
  { value: "demo", label: "Request a Demo", icon: CuteMessageSquareIcon },
  { value: "partnership", label: "Partnership", icon: CuteUsersIcon },
];

export default function ContactPage() {
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    company: "",
    teamSize: "",
    interest: "enterprise",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/contact-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      setIsSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-background/80 backdrop-blur-md border-b border-black/5 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/" className="flex items-center gap-3 group">
              <AppLogo size="md" className="relative z-10" />
              <span className="font-bold text-xl tracking-tight text-foreground">
                AppMeee
              </span>
            </Link>
            <Link href="/pricing">
              <Button
                variant="ghost"
                className="text-muted-foreground"
              >
                <CuteArrowLeftIcon className="w-4 h-4 mr-2" />
                Back to Pricing
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <div className="pt-32 pb-24 px-4">
        <div className="max-w-2xl mx-auto">
          {isSubmitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-16"
            >
              <div className="w-20 h-20 rounded-full bg-brand-500/10 flex items-center justify-center mx-auto mb-6">
                <CuteCheckCircleIcon className="w-10 h-10 text-brand-500" />
              </div>
              <h1 className="text-3xl font-bold mb-4">Message Sent!</h1>
              <p className="text-muted-foreground mb-8 max-w-md mx-auto">
                Thanks for reaching out. Our sales team will get back to you
                within 1 business day. We've sent a confirmation to your email.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/pricing">
                  <Button variant="outline">View Pricing</Button>
                </Link>
                <Link href="/auth/signup">
                  <Button className="bg-brand-600 hover:bg-brand-500 text-white">
                    Start Free Trial
                  </Button>
                </Link>
              </div>
            </motion.div>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center mb-12"
              >
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/20 bg-amber-500/5 dark:bg-amber-500/10 backdrop-blur-sm mb-6">
                  <CuteCrownIcon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                    Enterprise & Sales
                  </span>
                </div>
                <h1 className="text-4xl font-bold mb-4">Let's talk</h1>
                <p className="text-lg text-muted-foreground">
                  Tell us about your needs and we'll find the right solution for
                  your team.
                </p>
              </motion.div>

              <motion.form
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                onSubmit={handleSubmit}
                className="space-y-6 bg-[#fef9f4] dark:bg-white/[0.02] rounded-3xl p-8 border border-black/5 dark:border-white/5"
              >
                {/* Interest Selection */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium text-foreground/80 dark:text-foreground/80">
                    I'm interested in...
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    {interests.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          setFormState({ ...formState, interest: item.value })
                        }
                        className={`p-4 rounded-xl border text-left transition-all ${
                          formState.interest === item.value
                            ? "border-brand-500 bg-brand-500/10 dark:bg-brand-500/20"
                            : "border-black/10 dark:border-white/10 hover:border-black/20 dark:hover:border-white/20"
                        }`}
                      >
                        <item.icon
                          className={`w-5 h-5 mb-2 ${
                            formState.interest === item.value
                              ? "text-brand-600 dark:text-brand-400"
                              : "text-muted-foreground"
                          }`}
                        />
                        <div
                          className={`text-sm font-medium ${
                            formState.interest === item.value
                              ? "text-brand-700 dark:text-brand-300"
                              : "text-foreground/80 dark:text-foreground/80"
                          }`}
                        >
                          {item.label}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={formState.name}
                      onChange={(e) =>
                        setFormState({ ...formState, name: e.target.value })
                      }
                      placeholder="John Doe"
                      required
                      className="bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Work Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formState.email}
                      onChange={(e) =>
                        setFormState({ ...formState, email: e.target.value })
                      }
                      placeholder="john@company.com"
                      required
                      className="bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10"
                    />
                  </div>
                </div>

                {/* Company & Team Size */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="company">Company</Label>
                    <Input
                      id="company"
                      value={formState.company}
                      onChange={(e) =>
                        setFormState({ ...formState, company: e.target.value })
                      }
                      placeholder="Acme Inc."
                      className="bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Team Size</Label>
                    <div className="flex flex-wrap gap-2">
                      {teamSizes.map((size) => (
                        <button
                          key={size.value}
                          type="button"
                          onClick={() =>
                            setFormState({ ...formState, teamSize: size.value })
                          }
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            formState.teamSize === size.value
                              ? "bg-brand-500 text-white"
                              : "bg-white dark:bg-white/[0.06] text-muted-foreground border border-black/10 dark:border-white/10 hover:border-black/20"
                          }`}
                        >
                          {size.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Message */}
                <div className="space-y-2">
                  <Label htmlFor="message">How can we help?</Label>
                  <textarea
                    id="message"
                    value={formState.message}
                    onChange={(e) =>
                      setFormState({ ...formState, message: e.target.value })
                    }
                    placeholder="Tell us about your messaging needs, team size, or any questions you have..."
                    rows={4}
                    className="w-full px-4 py-3 rounded-xl bg-white dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none"
                  />
                </div>

                {/* Error */}
                {error && (
                  <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                    {error}
                  </div>
                )}

                {/* Submit */}
                <Button
                  type="submit"
                  disabled={isSubmitting || !formState.name || !formState.email}
                  className="w-full h-12 bg-gradient-to-r from-brand-500 to-cyan-500 text-white hover:from-brand-600 hover:to-cyan-600 font-semibold shadow-lg shadow-brand-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <CuteLoaderIcon className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <CuteMailIcon className="w-4 h-4 mr-2" />
                      Send Message
                    </>
                  )}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  We typically respond within 1 business day.
                </p>
              </motion.form>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-black/5 dark:border-white/5 py-12 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <AppLogo size="sm" />
            <span className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} AppMeee Inc.
            </span>
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link
              href="/privacy"
              className="hover:text-foreground transition-colors"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="hover:text-foreground transition-colors"
            >
              Terms
            </Link>
            <Link
              href="/"
              className="hover:text-foreground transition-colors"
            >
              Home
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
