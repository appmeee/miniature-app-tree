'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  CuteMailIcon,
  CuteCheckCircleIcon,
  CuteAlertIcon,
  CuteBellIcon,
} from '@/components/icons/cute-icons';

type SubscriptionType = 'email' | 'webhook';

export function SubscribeToUpdates() {
  const [isOpen, setIsOpen] = useState(false);
  const [subscriptionType, setSubscriptionType] = useState<SubscriptionType>('email');
  const [email, setEmail] = useState('');
  const [webhook, setWebhook] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/status/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          subscriptionType === 'email'
            ? { email }
            : { webhook }
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to subscribe');
      }

      setSuccess(true);
      setTimeout(() => {
        setIsOpen(false);
        setSuccess(false);
        setEmail('');
        setWebhook('');
      }, 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <Button
        variant="outline"
        onClick={() => setIsOpen(true)}
        className="gap-2"
      >
        <CuteBellIcon className="h-4 w-4" />
        Subscribe to Updates
      </Button>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <CuteBellIcon className="h-4 w-4" />
          Subscribe to Updates
        </h3>
        <button
          onClick={() => setIsOpen(false)}
          className="text-slate-400 hover:text-slate-600 dark:hover:text-gray-300"
        >
          ×
        </button>
      </div>

      {success ? (
        <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
          <CuteCheckCircleIcon className="h-5 w-5" />
          <span>
            {subscriptionType === 'email'
              ? 'Check your email to confirm your subscription.'
              : 'Webhook subscription created successfully!'}
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSubscriptionType('email')}
              className={cn(
                'flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                subscriptionType === 'email'
                  ? 'bg-teal-100 dark:bg-indigo-900/50 text-teal-700 dark:text-indigo-300'
                  : 'bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-gray-400 hover:bg-slate-200 dark:hover:bg-gray-700'
              )}
            >
              <CuteMailIcon className="h-4 w-4 inline-block mr-2" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setSubscriptionType('webhook')}
              className={cn(
                'flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                subscriptionType === 'webhook'
                  ? 'bg-teal-100 dark:bg-indigo-900/50 text-teal-700 dark:text-indigo-300'
                  : 'bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-gray-400 hover:bg-slate-200 dark:hover:bg-gray-700'
              )}
            >
              Webhook
            </button>
          </div>

          {subscriptionType === 'email' ? (
            <div>
              <label className="text-sm text-slate-600 dark:text-gray-400">
                Email address
              </label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-1"
              />
            </div>
          ) : (
            <div>
              <label className="text-sm text-slate-600 dark:text-gray-400">
                Webhook URL
              </label>
              <Input
                type="url"
                placeholder="https://your-server.com/webhook"
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
                required
                className="mt-1"
              />
              <p className="text-xs text-slate-500 dark:text-gray-500 mt-1">
                We&apos;ll POST JSON payloads to this URL when status changes.
              </p>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm">
              <CuteAlertIcon className="h-4 w-4" />
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full"
          >
            {loading ? 'Subscribing...' : 'Subscribe'}
          </Button>

          <p className="text-xs text-center text-slate-500 dark:text-gray-500">
            You can unsubscribe at any time.
          </p>
        </form>
      )}
    </div>
  );
}
