import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fetchAllPhilosophers } from "../lib/api";
import { factLine } from "../lib/clean";
import { useWaking } from "../hooks/useWaking";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import WakeNotice from "../components/WakeNotice";

interface Entry { slug: string; name: string; facts: string }

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// File "14th Dalai Lama" under D, not before A.
const sortKey = (name: string) => plain(name).replace(/^[^a-z]*\d\S*\s+|^[^a-z]+/, "");

async function loadEntries(): Promise<Entry[]> {
  const all = await fetchAllPhilosophers();
  return all
    .map((p) => ({
      slug: p.slug,
      name: p.philosopher_name,
      facts: factLine(p),
    }))
    .sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name)));
}

export default function ArchivePage({ initial }: { initial: Entry[] | null }) {
  const { data, status, retry } = useWaking(initial, loadEntries, "archive");
  const [filter, setFilter] = useState("");

  const groups = useMemo(() => {
    const term = plain(filter.trim());
    const byLetter = new Map<string, Entry[]>();
    for (const e of data || []) {
      if (term && !plain(`${e.name} ${e.facts}`).includes(term)) continue;
      const first = sortKey(e.name).match(/[a-z]/)?.[0].toUpperCase() || "#";
      byLetter.set(first, [...(byLetter.get(first) || []), e]);
    }
    return Array.from(byLetter);
  }, [data, filter]);

  return (
    <>
      <Head>
        <title>All thinkers — Enlyghten</title>
        <meta name="description" content="Every philosopher in the Enlyghten archive, from A to Z." />
      </Head>
      <Navbar />
      <div className="shell">
        <main>
          <div className="page-head">
            <h1>All thinkers</h1>
            {data && <p>{data.length} philosophers, from A to Z.</p>}
          </div>

          {!data ? <WakeNotice status={status} retry={retry} /> : (
            <>
              <div className="index-tools">
                <label htmlFor="filter">Filter this list</label>
                <input
                  id="filter" type="search" value={filter} placeholder="Name, era or year"
                  onChange={(e) => setFilter(e.target.value)}
                />
                <nav aria-label="Letters">
                  {groups.map(([letter]) => <a key={letter} href={`#letter-${letter}`}>{letter}</a>)}
                </nav>
              </div>

              {groups.length === 0 && (
                <div className="notice"><h2>No matches</h2><button className="btn" onClick={() => setFilter("")}>Clear filter</button></div>
              )}
              {groups.map(([letter, entries]) => (
                <section key={letter} id={`letter-${letter}`} className="index-group">
                  <h2>{letter}</h2>
                  <ul>
                    {entries.map((e) => (
                      <li key={e.slug}><Link href={`/${e.slug}`}>{e.name}{e.facts && <small>{e.facts}</small>}</Link></li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </main>
        <Footer />
      </div>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  try {
    const initial = await loadEntries();
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return { props: { initial } };
  } catch {
    res.statusCode = 503;
    return { props: { initial: null } };
  }
};
