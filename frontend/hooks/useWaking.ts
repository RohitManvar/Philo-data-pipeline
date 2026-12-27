import { useEffect, useRef, useState } from "react";
import { ApiError } from "../lib/api";

const DELAYS = [0, 2_000, 4_000, 8_000, 15_000, 30_000];

export type WakeStatus = "ready" | "waking" | "failed";

/**
 * Pages render without data when the API is asleep. This keeps asking from the
 * browser until it answers. `key` identifies what is being shown.
 */
export function useWaking<T>(initial: T | null, load: () => Promise<T>, key: string) {
  const [recovered, setRecovered] = useState<{ key: string; data: T } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const data = initial ?? (recovered?.key === key ? recovered.data : null);
  const missing = data === null && failedKey !== key;

  useEffect(() => {
    if (!missing) return;
    let live = true;
    (async () => {
      for (const delay of DELAYS) {
        await new Promise((r) => setTimeout(r, delay));
        if (!live) return;
        try {
          const fresh = await loadRef.current();
          if (live) setRecovered({ key, data: fresh });
          return;
        } catch (e) {
          if (e instanceof ApiError && e.status < 500) break;
        }
      }
      if (live) setFailedKey(key);
    })();
    return () => { live = false; };
  }, [missing, key]);

  const status: WakeStatus = data !== null ? "ready" : missing ? "waking" : "failed";
  return { data, status, retry: () => setFailedKey(null) };
}
