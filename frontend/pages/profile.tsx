import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { fetchPhilosophers, Philosopher } from "../lib/api";
import { knownEra } from "../lib/eras";
import { fetchSaved, removeSaved, SavedPhilosopher } from "../lib/saved";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import PhilosopherCard from "../components/PhilosopherCard";

function topEra(list: SavedPhilosopher[]): string | null {
  const counts = new Map<string, number>();
  for (const p of list) {
    const era = knownEra(p.era);
    if (era) counts.set(era, (counts.get(era) || 0) + 1);
  }
  return Array.from(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  const email = user?.email;
  const [saved, setSaved] = useState<SavedPhilosopher[] | null>(null);
  const [error, setError] = useState("");
  const [suggested, setSuggested] = useState<Philosopher[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/signin?next=/profile");
  }, [status, router]);

  useEffect(() => {
    if (!email) return;
    fetchSaved().then(setSaved).catch(() => setError("Your reading list is unavailable right now. Try again in a minute."));
  }, [email]);

  const era = saved ? topEra(saved) : null;
  useEffect(() => {
    if (!era) { setSuggested([]); return; }
    let live = true;
    fetchPhilosophers({ era, limit: 50 }).then((r) => live && setSuggested(r.data)).catch(() => {});
    return () => { live = false; };
  }, [era]);

  const remove = async (slug: string) => {
    setError("");
    try {
      await removeSaved(slug);
      setSaved((list) => list && list.filter((p) => p.slug !== slug));
    } catch {
      setError("Couldn’t remove it. Try again.");
    }
  };

  const next = suggested.filter((p) => !saved?.some((s) => s.slug === p.slug)).slice(0, 4);

  return (
    <>
      <Head><title>Your reading list — Enlyghten</title></Head>
      <Navbar />
      <div className="shell">
        <main>
          {user && (
            <>
              <div className="page-head">
                <h1>Your reading list</h1>
                <p>
                  Signed in as {user.name ? `${user.name} (${email})` : email}.{" "}
                  <button className="link" onClick={() => signOut({ callbackUrl: "/" })}>Sign out</button>
                </p>
              </div>

              {error && <p className="error" role="alert">{error}</p>}
              {!saved && !error && <div className="notice" role="status"><div className="notice-bar" /><p>Loading your list…</p></div>}
              {saved?.length === 0 && (
                <div className="notice">
                  <h2>Nothing saved yet</h2>
                  <p>Open a philosopher and choose “Save to reading list”.</p>
                  <Link href="/" className="btn btn-solid">Find someone to read</Link>
                </div>
              )}
              {saved && saved.length > 0 && (
                <ul className="reading">
                  {saved.map((p) => (
                    <li key={p.slug}>
                      <div>
                        <Link href={`/${p.slug}`}>{p.name}</Link>
                        {p.era && <small>{p.era}</small>}
                        {p.note && <p className="note">{p.note}</p>}
                      </div>
                      <button className="btn" onClick={() => remove(p.slug)} aria-label={`Remove ${p.name}`}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}

              {next.length > 0 && (
                <section className="related">
                  <div className="section-head"><h2>More {era} thinkers</h2></div>
                  <ul className="grid">{next.map((p) => <PhilosopherCard key={p.id} p={p} />)}</ul>
                </section>
              )}
            </>
          )}
        </main>
        <Footer />
      </div>
    </>
  );
}
