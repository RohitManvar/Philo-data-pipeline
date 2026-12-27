import type { Philosopher } from "./api";

export interface SavedPhilosopher {
  slug: string;
  name: string;
  era: string | null;
  school: string | null;
  note: string;
  savedAt: string;
}

async function call(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`/api/saved${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Reading list responded with ${res.status}`);
  return res.json();
}

export const fetchSaved = (): Promise<SavedPhilosopher[]> => call("");

export const savePhilosopher = (p: Philosopher) =>
  call("", "POST", { slug: p.slug, philosopher_name: p.philosopher_name, era: p.era, school: p.school });

export const removeSaved = (slug: string) => call(`/${encodeURIComponent(slug)}`, "DELETE");

export const saveNote = (slug: string, note: string) =>
  call(`/${encodeURIComponent(slug)}`, "PATCH", { note });
