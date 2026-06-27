"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-bg-deep text-text-primary">
          <div className="text-center max-w-md px-6">
            <span className="material-symbols-outlined text-6xl text-red-400 mb-4">error</span>
            <h1 className="text-xl font-bold mb-2">Something went wrong</h1>
            <p className="text-sm text-text-secondary mb-6">
              A critical error occurred. Please try refreshing the page.
            </p>
            <button
              onClick={reset}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Try Again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
