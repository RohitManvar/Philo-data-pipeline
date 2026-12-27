import { knownEra } from "./eras";

/** Strip Wikipedia citation brackets like [1], [a], [nb 2], etc. */
export function cleanText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/\[[^\]]{0,10}\]/g, "")           // [1], [a], [nb 2], etc.
    .replace(/\(\s*\d{4}-\d{2}-\d{2}\s*\)/g, "") // (1895-05-11)
    // Strip non-Latin scripts (Hebrew, Arabic, CJK, Devanagari, etc.)
    .replace(/[֐-׿؀-ۿऀ-ॿ一-鿿぀-ヿ가-힯]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/" ([^"]+) "/g, '"$1"')            // " Freddie " → "Freddie"
    .trim();
}

/** Reduce a raw Wikipedia birth/death string to a year: "1724", "c. 428 BC", "4th century BC". */
export function year(raw: string | null | undefined): string {
  if (!raw) return "";
  const decade = raw.match(/\b\d{2,4}s\b(?:\s*(?:BCE?|CE|AD)\b)?/);
  if (decade) return decade[0];
  const circa = /\b(c\.|circa|ca\.)/i.test(raw) ? "c. " : "";
  const era = raw.match(/\b(\d{1,4})(?:\s*[–/-]\s*\d+)?\s*(BCE?|CE|AD)\b/);
  if (era) return `${circa}${era[1]} ${era[2]}`;
  const plain = raw.match(/\b\d{4}\b/);
  if (plain) return `${circa}${plain[0]}`;
  const century = raw.match(/\b\d{1,2}(?:st|nd|rd|th)[\s-]century(?:\s*(?:BCE?|CE|AD))?/i);
  if (century) return century[0];
  const early = raw.match(/\b\d{3}\b/);
  return early ? `${circa}${early[0]}` : "";
}

export function lifespan(p: { birth: string | null; death: string | null }): string {
  const born = year(p.birth);
  const died = year(p.death);
  if (born && died) return `${born} – ${died}`;
  if (born) return `Born ${born}`;
  return died ? `Died ${died}` : "";
}

/** One line of facts: "Ancient, 384 BC – 322 BC" or "Contemporary, born 1955". */
export function factLine(p: { era: string | null; birth: string | null; death: string | null }): string {
  const life = lifespan(p);
  const era = knownEra(p.era);
  return era && life ? `${era}, ${life.replace(/^(Born|Died)/, (w) => w.toLowerCase())}` : era || life;
}

/** Drop bracketed asides (pronunciations, native names, dates), including nested ones. */
export function withoutAsides(text: string): string {
  let out = text;
  let previous;
  do {
    previous = out;
    out = out.replace(/\s*\([^()]*\)/g, "");
  } while (out !== previous);
  return out.replace(/\s+([,.;:])/g, "$1");
}

/** The introduction as clean paragraphs. */
export function paragraphs(intro: string): string[] {
  return intro.split(/\n{2,}/).map((p) => withoutAsides(cleanText(p))).filter(Boolean);
}

/** Split off the first sentence without tripping on "c.", "St." or initials. */
export function splitLede(text: string): [string, string] {
  const ends = /[.!?]["”’]?\s+(?=["“‘]?[A-Z])/g;
  let m: RegExpExecArray | null;
  while ((m = ends.exec(text))) {
    const word = text.slice(0, m.index).split(/[\s(.]/).pop() || "";
    if (word.length < 2 || /^(St|Dr|Mr|Mrs|Ms|Prof|Jr|Sr|vs|ca|fl)$/.test(word)) continue;
    const cut = m.index + m[0].length;
    return [text.slice(0, cut).trim(), text.slice(cut)];
  }
  return [text, ""];
}

/** Turn an infobox value into list items. */
export function splitList(raw: string | null | undefined): string[] {
  const text = cleanText(raw);
  if (!text) return [];
  if (text.includes(" · ")) return text.split(" · ").filter(Boolean);
  const parts = text.split(/\s*[,·;]\s*/).filter(Boolean);
  if (parts.length > 1 || text.length < 40) return parts;

  // Older records lost their separators: "Theory of forms Platonic love".
  // A capital after a lowercase word starts a new item, unless it follows "of", "the"…
  const items: string[] = [];
  for (const word of text.split(" ")) {
    const last = items[items.length - 1];
    const tail = last?.split(" ").pop() || "";
    const startsItem = /^[A-Z]/.test(word) && /[a-z)]$/.test(tail) && !/^(of|the|and|in|to|a|de|on|for|as)$/.test(tail);
    if (!last || startsItem) items.push(word);
    else items[items.length - 1] = `${last} ${word}`;
  }
  return items;
}

/** Force image URL to HTTPS to avoid mixed-content blocks on Vercel. */
export function secureUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.replace(/^http:\/\//i, "https://");
}

/** Return true if a school name is suitable to display as a filter option. */
export function isCleanSchool(school: string): boolean {
  if (!school) return false;
  if (school.length > 40) return false;
  // Reject anything containing digits (dates, centuries like "18th-century")
  if (/\d/.test(school)) return false;
  // Reject known noisy patterns
  if (/century|BCE|B\.C|C\.E|\bAD\b|\bBC\b|Kali Yuga|millennium|venerate|denomin|philosophy$/i.test(school)) return false;
  // Reject entries with commas, parentheses, or quotes
  if (/[,()"]/.test(school)) return false;
  // Reject single-word lowercase entries (usually bad scrapes)
  if (school === school.toLowerCase() && !school.includes(" ")) return false;
  // Reject non-Latin scripts
  if (/[֐-׿؀-ۿऀ-ॿ一-鿿]+/.test(school)) return false;
  return true;
}
