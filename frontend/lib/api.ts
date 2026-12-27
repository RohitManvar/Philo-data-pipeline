const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Philosopher {
  id: number;
  philosopher_name: string;
  slug: string;
  intro: string;
  birth: string | null;
  death: string | null;
  era: string | null;
  school: string | null;
  main_ideas: string | null;
  influenced: string | null;
  influenced_by: string | null;
  image_url: string | null;
  wikipedia_url: string | null;
  scraped_at: string | null;
  /** Influences who have a page here, by name. Only on a single philosopher. */
  people?: Record<string, string>;
}

export interface PhilosopherList {
  total: number;
  page: number;
  limit: number;
  data: Philosopher[];
}

export class ApiError extends Error {
  constructor(public status: number) {
    super(`API responded with ${status}`);
  }
}

const ON_SERVER = typeof window === "undefined";

/**
 * The API sleeps when idle. The server gives up quickly so the page can render
 * and let the browser keep trying; the browser waits for the API to wake.
 */
async function get<T>(path: string): Promise<T> {
  const attempt = () =>
    fetch(`${API_BASE}${path}`, { signal: AbortSignal.timeout(ON_SERVER ? 5_000 : 60_000) });

  let res = await attempt();
  if (res.status >= 500) res = await attempt();
  if (!res.ok) throw new ApiError(res.status);
  return res.json();
}

export const PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100; // the API rejects anything larger

export interface Browse {
  q?: string;
  era?: string;
  school?: string;
  page?: number;
  limit?: number;
}

export function fetchPhilosophers({ q, era, school, page = 1, limit = PAGE_SIZE }: Browse = {}): Promise<PhilosopherList> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) {
    params.set("q", q);
    return get(`/philosophers/search?${params}`);
  }
  if (era) params.set("era", era);
  if (school) params.set("school", school);
  return get(`/philosophers${era || school ? "/filter" : ""}?${params}`);
}

export async function fetchAllPhilosophers(): Promise<Philosopher[]> {
  const first = await fetchPhilosophers({ limit: MAX_PAGE_SIZE });
  const pages = Math.ceil(first.total / MAX_PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      fetchPhilosophers({ page: i + 2, limit: MAX_PAGE_SIZE }))
  );
  return [first, ...rest].flatMap((r) => r.data);
}

export const fetchPhilosopher = (slug: string) => get<Philosopher>(`/philosophers/${encodeURIComponent(slug)}`);
export const fetchRandomPhilosopher = () => get<Philosopher>("/philosophers/random");
export const fetchDailyPhilosopher = () => get<Philosopher>("/philosophers/daily");
export const fetchEras = () => get<string[]>("/categories/eras");
export const fetchSchools = () => get<string[]>("/categories/schools");
