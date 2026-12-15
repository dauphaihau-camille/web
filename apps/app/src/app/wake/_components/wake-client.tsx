'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { LoadingIcon } from '@shared/components/loading-icon';
import { buttonVariants } from '@shared/components/ui/button';
import { publicEnv } from '@shared/lib/public-env';
import { cn } from '@shared/lib/utils';

const HEALTHCHECK_INTERVAL_MS = 3000;
const HEALTHCHECK_TIMEOUT_MS = 3000;
const STATUS_MESSAGE_DELAY_MS = 45000;
const MAX_AUTO_RETRY_MS = 90000;
const TIMED_OUT_MESSAGE =
  'The backend is still not responding after 90 seconds. Retry below; it may recover shortly.';

function getHealthUrl() {
  if (publicEnv.apiOrigin) {
    return `${publicEnv.apiOrigin}/health/live`;
  }
  return '/health/live';
}

async function isBackendHealthy(signal: AbortSignal) {
  const response = await fetch(getHealthUrl(), {
    cache: 'no-store',
    credentials: 'include',
    signal,
  });
  return response.ok;
}

type WakeClientProps = {
  nextPath: string;
  retryPath: string;
};

type WakeStatus = 'starting' | 'taking-longer' | 'timed-out';

export function WakeClient({ nextPath, retryPath }: WakeClientProps) {
  const router = useRouter();
  const isRedirectingRef = useRef(false);
  const [status, setStatus] = useState<WakeStatus>('starting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let retryTimerId: number | null = null;
    let requestTimeoutId: number | null = null;
    let activeController: AbortController | null = null;
    let isCancelled = false;
    let hasTimedOut = false;

    const longWaitTimerId = window.setTimeout(() => {
      if (!isCancelled && !hasTimedOut) {
        setStatus('taking-longer');
      }
    }, STATUS_MESSAGE_DELAY_MS);

    const maxAutoRetryTimerId = window.setTimeout(() => {
      hasTimedOut = true;
      activeController?.abort();
      setStatus('timed-out');
      setErrorMessage(TIMED_OUT_MESSAGE);
    }, MAX_AUTO_RETRY_MS);

    function clearRequestTimeout() {
      if (requestTimeoutId !== null) {
        window.clearTimeout(requestTimeoutId);
        requestTimeoutId = null;
      }
    }

    function scheduleRetry() {
      if (isCancelled || hasTimedOut || isRedirectingRef.current) {
        return;
      }

      retryTimerId = window.setTimeout(() => {
        void checkHealthAndRedirect();
      }, HEALTHCHECK_INTERVAL_MS);
    }

    async function checkHealthAndRedirect() {
      if (isRedirectingRef.current || isCancelled || hasTimedOut) {
        return;
      }

      try {
        activeController = new AbortController();
        requestTimeoutId = window.setTimeout(() => {
          activeController?.abort();
        }, HEALTHCHECK_TIMEOUT_MS);

        const isHealthy = await isBackendHealthy(activeController.signal);
        activeController = null;
        clearRequestTimeout();

        if (isHealthy) {
          isRedirectingRef.current = true;
          router.replace(nextPath);
          return;
        }

        setErrorMessage(null);
        scheduleRetry();
      }
      catch (error) {
        activeController = null;
        clearRequestTimeout();

        if (isCancelled || hasTimedOut) {
          return;
        }

        if (error instanceof DOMException && error.name === 'AbortError') {
          scheduleRetry();
          return;
        }

        setErrorMessage('Could not reach the backend yet. We will keep checking automatically.');
        scheduleRetry();
      }
    }

    void checkHealthAndRedirect();

    return () => {
      isCancelled = true;
      activeController?.abort();
      clearRequestTimeout();

      if (retryTimerId !== null) {
        window.clearTimeout(retryTimerId);
      }

      window.clearTimeout(longWaitTimerId);
      window.clearTimeout(maxAutoRetryTimerId);
    };
  }, [nextPath, router]);

  const description = status === 'timed-out'
    ? 'The backend is still not responding after 90 seconds. Retry below; it may recover shortly.'
    : status === 'taking-longer'
      ? 'Still starting. Free-tier cold starts can take up to a minute, so thanks for your patience.'
      : 'Backend runs on a free tier, first load may take ~1 min.';

  const isManualRetryAvailable = status === 'timed-out';

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-lg p-8 text-center">
        <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-5">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              Waking up Camille
            </h1>
            <p className="text-sm text-muted-foreground">
              {description}
            </p>
          </div>
          {errorMessage
            ? (
              <p role="alert" className="text-sm text-muted-foreground">
                {errorMessage}
              </p>
            )
            : null}
          {isManualRetryAvailable
            ? (
              <a
                href={retryPath}
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full')}
              >
                Retry now
              </a>
            )
            : (
              <span
                aria-disabled="true"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'lg' }),
                  'pointer-events-none w-full gap-2 opacity-50',
                )}
              >
                <LoadingIcon className="size-4" />
                Retry now
              </span>
            )}
        </div>
      </section>
    </main>
  );
}
