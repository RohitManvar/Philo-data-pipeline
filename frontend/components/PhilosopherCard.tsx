import Link from "next/link";
import type { Philosopher } from "../lib/api";
import { cleanText, factLine, secureUrl, withoutAsides } from "../lib/clean";
import Portrait from "./Portrait";

export default function PhilosopherCard({ p }: { p: Philosopher }) {
  const facts = factLine(p);
  // Without a picture the text takes its place, as in a newspaper column.
  const hasPicture = !!secureUrl(p.image_url);
  return (
    <li className={hasPicture ? "card" : "card card-text"}>
      {hasPicture && <Portrait p={p} />}
      <h3><Link href={`/${p.slug}`} className="card-link">{p.philosopher_name}</Link></h3>
      {facts && <p className="card-facts">{facts}</p>}
      <p className="card-intro">{withoutAsides(cleanText(p.intro))}</p>
    </li>
  );
}
