import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { ApiError, fetchPhilosopher, fetchPhilosophers, Philosopher } from "../lib/api";
import { factLine, paragraphs, secureUrl, splitLede, splitList, year } from "../lib/clean";
import { knownEra } from "../lib/eras";
import { fetchSaved, removeSaved, saveNote, savePhilosopher } from "../lib/saved";
import { useWaking } from "../hooks/useWaking";
import BackButton from "../components/BackButton";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import PhilosopherCard from "../components/PhilosopherCard";
import Portrait from "../components/Portrait";
import WakeNotice from "../components/WakeNotice";

function Actions({ p }: { p: Philosopher }) {
  const { data: session } = useSession();
  const email = session?.user?.email;
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!email) return;
    let live = true;
    fetchSaved()
      .then((list) => {
        const match = list.find((x) => x.slug === p.slug);
        if (live) { setSaved(!!match); setNote(match?.note || ""); }
      })
      .catch(() => live && setMessage("Your reading list is unavailable right now."));
    return () => { live = false; };
  }, [email, p.slug]);

  const run = async (work: () => Promise<unknown>, done: () => void, failure: string) => {
    setBusy(true);
    setMessage("");
    try { await work(); done(); } catch { setMessage(failure); } finally { setBusy(false); }
  };

  const toggle = () => {
    if (!email) return signIn(undefined, { callbackUrl: `/${p.slug}` });
    if (saved) {
      run(() => removeSaved(p.slug), () => { setSaved(false); setNote(""); setDraft(null); }, "Couldn’t remove it. Try again.");
    } else {
      run(() => savePhilosopher(p), () => setSaved(true), "Couldn’t save it. Try again.");
    }
  };

  const submitNote = (e: FormEvent) => {
    e.preventDefault();
    const text = (draft || "").trim();
    run(() => saveNote(p.slug, text), () => { setNote(text); setDraft(null); }, "Couldn’t save your note. Try again.");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title: p.philosopher_name, url });
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("Couldn’t share. Copy the address from your browser.");
    }
  };

  return (
    <div className="actions">
      <div className="actions-row">
        <button className={saved ? "btn" : "btn btn-solid"} onClick={toggle} disabled={busy} aria-pressed={saved}>
          {saved ? "Saved" : "Save to reading list"}
        </button>
        {saved && draft === null && (
          <button className="btn" onClick={() => setDraft(note)}>{note ? "Edit note" : "Add a note"}</button>
        )}
        <button className="btn" onClick={share}>Share</button>
        <span role="status" className="actions-message">{message}</span>
      </div>
      {saved && draft !== null ? (
        <form className="note-form" onSubmit={submitNote}>
          <label htmlFor="note">Your note</label>
          <input
            id="note" value={draft} maxLength={200} autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }}
          />
          <button className="btn btn-solid" disabled={busy}>Save note</button>
          <button type="button" className="btn" onClick={() => setDraft(null)}>Cancel</button>
        </form>
      ) : saved && note && <p className="note">{note}</p>}
    </div>
  );
}

function Names({ title, names, people = {} }: { title: string; names: string[]; people?: Record<string, string> }) {
  if (!names.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="names">
        {names.map((n) => <li key={n}>{people[n] ? <Link href={`/${people[n]}`}>{n}</Link> : n}</li>)}
      </ul>
    </section>
  );
}

function Related({ p }: { p: Philosopher }) {
  const [list, setList] = useState<Philosopher[]>([]);
  const era = knownEra(p.era);
  useEffect(() => {
    let live = true;
    setList([]);
    if (!era) return;
    fetchPhilosophers({ era, limit: 50 })
      .then(({ data }) => {
        const others = data.filter((x) => x.slug !== p.slug);
        const at = others.findIndex((x) => x.id > p.id);
        // Start from the reader's place in the list, so each page suggests different people.
        const next = at < 0 ? others : [...others.slice(at), ...others.slice(0, at)];
        if (live) setList(next.slice(0, 4));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [p.slug, era, p.id]);

  if (!list.length) return null;
  return (
    <section className="related">
      <div className="section-head"><h2>More {era} thinkers</h2></div>
      <ul className="grid">{list.map((x) => <PhilosopherCard key={x.id} p={x} />)}</ul>
    </section>
  );
}

function Article({ p }: { p: Philosopher }) {
  const [first = "", ...others] = paragraphs(p.intro);
  const [lede, rest] = splitLede(first);
  const body = [rest, ...others].filter(Boolean);
  const ideas = splitList(p.main_ideas);
  const facts: [string, string][] = ([
    ["Born", year(p.birth)],
    ["Died", year(p.death)],
    ["Era", knownEra(p.era) || ""],
    ["School", splitList(p.school).filter((s) => !/schools$/i.test(s)).slice(0, 4).join(", ")],
  ] as [string, string][]).filter(([, v]) => v);

  return (
    <>
      <article className="entry">
        <aside className="entry-side">
          <Portrait p={p} eager />
          {facts.length > 0 && (
            <dl>
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
        </aside>

        <div className="entry-main">
          <h1>{p.philosopher_name}</h1>
          <p className="entry-life">{factLine(p)}</p>
          <p className="entry-lede">{lede}</p>
          <Actions key={p.slug} p={p} />
          {body.map((text) => <p key={text} className="entry-body">{text}</p>)}

          {ideas.length > 0 && (
            <section>
              <h2>Key ideas</h2>
              <ul className="ideas">{ideas.map((i) => <li key={i}>{i}</li>)}</ul>
            </section>
          )}
          <Names title="Influenced by" names={splitList(p.influenced_by)} people={p.people} />
          <Names title="Influenced" names={splitList(p.influenced)} people={p.people} />

          {p.wikipedia_url && (
            <p className="source">
              Adapted from <a href={p.wikipedia_url} target="_blank" rel="noopener noreferrer">the Wikipedia article on {p.philosopher_name}</a>,
              where you can read the full biography.
            </p>
          )}
        </div>
      </article>
      <Related p={p} />
    </>
  );
}

export default function PhilosopherPage({ initial, slug }: { initial: Philosopher | null; slug: string }) {
  const { data: p, status, retry } = useWaking(initial, () => fetchPhilosopher(slug), slug);
  const summary = p ? (paragraphs(p.intro)[0] || "").slice(0, 155) : "";
  const image = secureUrl(p?.image_url);

  return (
    <>
      <Head>
        <title>{p ? `${p.philosopher_name} — Enlyghten` : "Enlyghten"}</title>
        {p && <meta name="description" content={summary} />}
        {p && <meta property="og:title" content={p.philosopher_name} />}
        {p && <meta property="og:description" content={summary} />}
        {image && <meta property="og:image" content={image} />}
      </Head>
      <Navbar />
      <div className="shell">
        <main>
          <div className="back-row"><BackButton /></div>
          {p ? <Article p={p} /> : <WakeNotice status={status} retry={retry} />}
        </main>
        <Footer />
      </div>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const slug = params!.slug as string;
  try {
    const initial = await fetchPhilosopher(slug);
    if (initial.slug !== slug) return { redirect: { destination: `/${initial.slug}`, permanent: false } };
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return { props: { initial, slug } };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { notFound: true };
    res.statusCode = 503;
    return { props: { initial: null, slug } };
  }
};
