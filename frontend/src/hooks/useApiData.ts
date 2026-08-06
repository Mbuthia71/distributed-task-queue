import { useEffect, useState } from "react";

/**
 * Fetches data through a real backend call, falling back to the given mock
 * value if the request fails (e.g. not authenticated, endpoint not ready).
 * Re-runs whenever `deps` changes.
 */
export function useApiData<T>(fetcher: () => Promise<T>, fallback: T, deps: unknown[] = []) {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetcher()
      .then((d) => {
        if (alive) {
          // Ensure arrays are never null
          if (Array.isArray(fallback) && (d === null || d === undefined)) {
            setData(fallback);
          } else {
            setData(d);
          }
        }
      })
      .catch((e) => {
        if (alive) {
          setError(e instanceof Error ? e.message : "Failed to load");
          setData(fallback);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const refetch = () => setTick((t) => t + 1);

  return { data, loading, error, refetch };
}
