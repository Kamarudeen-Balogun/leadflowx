"use client";

export default function DuplicatesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="text-center max-w-md px-6">
        <span className="material-symbols-outlined text-5xl text-red-400 mb-4">content_copy</span>
        <h2 className="text-lg font-bold mb-2">Duplicates failed to load</h2>
        <p className="text-sm text-text-secondary mb-6">{error.message || "Could not load duplicate leads."}</p>
        <button onClick={reset} className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
          Retry
        </button>
      </div>
    </div>
  );
}
