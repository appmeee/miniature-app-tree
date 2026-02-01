'use client';

import { useState, useEffect } from 'react';
import { ExternalLink, Globe, Loader2, ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LinkPreviewData } from '@/lib/utils/link-preview';

interface LinkPreviewProps {
  url: string;
  className?: string;
}

export function LinkPreview({ url, className }: LinkPreviewProps) {
  const [preview, setPreview] = useState<LinkPreviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function fetchPreview() {
      try {
        setIsLoading(true);
        setError(false);

        const response = await fetch('/api/unfurl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch preview');
        }

        const data = await response.json();

        if (mounted && data.preview) {
          setPreview(data.preview);
        } else if (mounted) {
          setError(true);
        }
      } catch {
        if (mounted) {
          setError(true);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    fetchPreview();

    return () => {
      mounted = false;
    };
  }, [url]);

  // Don't render anything if there's an error or no preview
  if (error || (!isLoading && !preview)) {
    return null;
  }

  // Loading state
  if (isLoading) {
    return (
      <div
        className={cn(
          'mt-2 flex items-center gap-2 rounded-lg border border-border/50 bg-muted/30 p-3',
          className
        )}
      >
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <span className="text-sm text-muted-foreground">Loading preview...</span>
      </div>
    );
  }

  if (!preview) return null;

  const hostname = new URL(url).hostname.replace('www.', '');

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'mt-2 block overflow-hidden rounded-lg border border-border/50 bg-card/50 transition-colors hover:bg-card/80',
        className
      )}
    >
      <div className="flex">
        {/* Image thumbnail - use regular img for arbitrary external domains */}
        {preview.image && !imageError && (
          <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden bg-muted sm:h-28 sm:w-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview.image}
              alt={preview.title || 'Link preview'}
              className="h-full w-full object-cover"
              onError={() => setImageError(true)}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
        {/* Show placeholder when image fails to load */}
        {preview.image && imageError && (
          <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center bg-muted sm:h-28 sm:w-28">
            <ImageOff className="h-6 w-6 text-muted-foreground/50" />
          </div>
        )}

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col justify-center p-3">
          {/* Site name / hostname */}
          <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {preview.favicon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview.favicon}
                alt=""
                width={12}
                height={12}
                className="h-3 w-3 rounded-sm"
                onError={(e) => {
                  // Hide broken favicon, show globe instead
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
                referrerPolicy="no-referrer"
              />
            ) : null}
            <Globe className={cn('h-3 w-3', preview.favicon && 'hidden')} />
            <span className="truncate">
              {preview.siteName || hostname}
            </span>
            <ExternalLink className="ml-auto h-3 w-3 flex-shrink-0 opacity-50" />
          </div>

          {/* Title */}
          {preview.title && (
            <h4 className="line-clamp-2 text-sm font-medium leading-tight text-foreground">
              {preview.title}
            </h4>
          )}

          {/* Description */}
          {preview.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {preview.description}
            </p>
          )}
        </div>
      </div>
    </a>
  );
}

/**
 * Component to render multiple link previews from a message
 */
interface LinkPreviewsProps {
  text: string;
  maxPreviews?: number;
  className?: string;
}

export function LinkPreviews({
  text,
  maxPreviews = 3,
  className,
}: LinkPreviewsProps) {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;

    // Import dynamically to avoid SSR issues
    import('@/lib/utils/link-preview').then(({ extractUrls, shouldSkipPreview }) => {
      if (!mounted) return;

      const extracted = extractUrls(text);
      const filtered = extracted
        .filter((url) => !shouldSkipPreview(url))
        .slice(0, maxPreviews);
      setUrls(filtered);
    });

    return () => {
      mounted = false;
    };
  }, [text, maxPreviews]);

  if (urls.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-2', className)}>
      {urls.map((url) => (
        <LinkPreview key={url} url={url} />
      ))}
    </div>
  );
}
