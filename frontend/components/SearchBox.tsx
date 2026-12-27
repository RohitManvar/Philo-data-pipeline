import { useRouter } from "next/router";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";

interface Suggestion { slug: string; philosopher_name: string; era: string | null }

export default function SearchBox() {
  const router = useRouter();
  const routeQuery = (router.query.q as string) || "";
  const [q, setQ] = useState(routeQuery);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setQ(routeQuery); }, [routeQuery]);

  // "/" jumps to search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setActive(-1);
    const term = q.trim();
    if (term.length < 2) { setItems([]); return; }
    const controller = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then(setItems)
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(t); controller.abort(); };
  }, [q]);

  const go = (path: string) => {
    setOpen(false);
    input.current?.blur();
    router.push(path);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (items[active]) return go(`/${items[active].slug}`);
    go(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); setActive(-1); }
    if (!items.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    setOpen(true);
    // Cycle through the suggestions and back to the text field (-1).
    const slots = items.length + 1;
    const step = e.key === "ArrowDown" ? 1 : -1;
    setActive((i) => ((i + 1 + step + slots) % slots) - 1);
  };

  const showing = open && items.length > 0;

  return (
    <form className="search" role="search" onSubmit={submit}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
      </svg>
      <input
        ref={input} type="search" name="q" autoComplete="off" value={q}
        placeholder="Search a name or an idea"
        aria-label="Search philosophers"
        role="combobox" aria-expanded={showing} aria-controls="search-list" aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `search-${active}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <kbd aria-hidden="true">/</kbd>
      <ul id="search-list" role="listbox" aria-label="Suggestions" className="search-list" hidden={!showing}>
        {items.map((s, i) => (
          <li
            key={s.slug} id={`search-${i}`} role="option" aria-selected={i === active}
            onMouseDown={(e) => { e.preventDefault(); go(`/${s.slug}`); }}
          >
            <span>{s.philosopher_name}</span>
            {s.era && <small>{s.era}</small>}
          </li>
        ))}
      </ul>
    </form>
  );
}
