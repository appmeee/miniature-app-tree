'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { CuteAlertIcon, CuteRefreshIcon, CuteHomeIcon } from '@/components/icons/cute-icons'
import { useTranslation } from '@/lib/i18n'

const isDevelopment = process.env.NODE_ENV === 'development'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const { t } = useTranslation()

  useEffect(() => {
    // Log error to server-side logging service
    // In production, this sends to your logging infrastructure
    console.error('[Client Error]', {
      message: error.message,
      digest: error.digest,
      stack: isDevelopment ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 p-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
          <CuteAlertIcon className="h-8 w-8 text-red-600 dark:text-red-400" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('errors.page.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {isDevelopment
              ? error.message
              : t('errors.page.description')}
          </p>
        </div>

        {/* Only show error details in development */}
        {isDevelopment && error.stack && (
          <div className="bg-gray-900 text-gray-100 p-4 rounded-lg text-left text-xs font-mono overflow-auto max-h-48">
            <pre className="whitespace-pre-wrap">{error.stack}</pre>
          </div>
        )}

        {/* Error digest for support reference (safe to show) */}
        {error.digest && (
          <p className="text-xs text-gray-500 dark:text-gray-500">
            {t('errors.page.errorId', { digest: error.digest })}
          </p>
        )}

        <div className="flex items-center justify-center gap-3">
          <Button onClick={reset} variant="default" className="gap-2">
            <CuteRefreshIcon className="h-4 w-4" />
            {t('errors.page.tryAgain')}
          </Button>
          <Button
            onClick={() => window.location.href = '/'}
            variant="outline"
            className="gap-2"
          >
            <CuteHomeIcon className="h-4 w-4" />
            {t('errors.page.goHome')}
          </Button>
        </div>
      </div>
    </div>
  )
}
