import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import {
  fetchDailyPhilosopher, fetchEras, fetchPhilosophers, fetchRandomPhilosopher, fetchSchools,
  Philosopher, PhilosopherList,
} from "../lib/api";
import { factLine, isCleanSchool, paragraphs, splitLede, splitList } from "../lib/clean";
import { ERAS } from "../lib/eras";
import { useWaking } from "../hooks/useWaking";
import Footer from "../components/Footer";
import Intro from "../components/Intro";
import Navbar from "../components/Navbar";
import PhilosopherCard from "../components/PhilosopherCard";
import Portrait from "../components/Portrait";
import WakeNotice from "../components/WakeNotice";

interface View { q: string; era: string; school: string; page: number }
interface HomeData {
  result: PhilosopherList;
  eras: string[];
  schools: string[];
  daily: Philosopher | null;
}

async function loadHome(view: View): Promise<HomeData> {
  const [result, eras, schools, daily] = await Promise.all([
    fetchPhilosophers(view),
    fetchEras(),
    fetchSchools(),
    fetchDailyPhilosopher().catch(() => null),
  ]);
  return { result, eras, schools: schools.filter(isCleanSchool), daily };
}

function urlFor({ q, era, school, page }: Partial<View>) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (era) p.set("era", era);
  if (school) p.set("school", school);
  if (page && page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

function Masthead() {
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);
  return (
    <div className="masthead">
      <h1>Enl<i>y</i>ghten</h1>
      <div className="masthead-line">
        <span>{date || "\u00a0"}</span>
        <span>All the philosophy that&rsquo;s fit to read</span>
      </div>
    </div>
  );
}

function LeadStory({ p }: { p: Philosopher }) {
  const [lede, rest] = splitLede(paragraphs(p.intro)[0] || "");
  const ideas = splitList(p.main_ideas).slice(0, 4);
  return (
    <article className="lead">
      <Portrait p={p} eager />
      <div className="lead-text">
        <p className="lead-label">Philosopher of the day</p>
        <h2><Link href={`/${p.slug}`} className="card-link">{p.philosopher_name}</Link></h2>
        <p className="lead-facts">{factLine(p)}</p>
        <p className="lead-lede">{lede}</p>
        {rest && <p className="lead-rest">{rest}</p>}
        {ideas.length > 0 && <p className="lead-ideas"><b>Known for</b> {ideas.join(", ")}</p>}
      </div>
    </article>
  );
}

export default function Home({ initial, view }: { initial: HomeData | null; view: View }) {
  const router = useRouter();
  const here = urlFor(view);
  const { data, status, retry } = useWaking(initial, () => loadHome(view), here);
  const [surprise, setSurprise] = useState<"idle" | "busy" | "failed">("idle");

  const { q, era, school, page } = view;
  const filtered = !!(q || era || school);
  const frontPage = !filtered && page === 1;
  const eras = ERAS.filter((e) => !data || data.eras.includes(e) || e === era);
  const pages = data ? Math.ceil(data.result.total / data.result.limit) : 0;
  const title = q ? `Results for “${q}”` : era ? `${era} philosophy` : school || "From the archive";

  // On phones the era tabs scroll sideways: keep the chosen one in view.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = tabs.current;
    const chosen = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !chosen) return;
    const offset = chosen.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    nav.scrollLeft += offset - (nav.clientWidth - chosen.offsetWidth) / 2;
  }, [era]);

  const surpriseMe = async () => {
    setSurprise("busy");
    try {
      await router.push(`/${(await fetchRandomPhilosopher()).slug}`);
    } catch {
      setSurprise("failed");
    }
  };

  return (
    <>
      <Head>
        <title>{filtered ? `${title} — Enlyghten` : "Enlyghten — A daily newspaper of philosophy"}</title>
        <meta name="description" content="Explore history's philosophers: their lives, their ideas and who they influenced." />
        <meta property="og:title" content="Enlyghten" />
        <meta property="og:description" content="A daily newspaper of philosophy." />
      </Head>

      {frontPage && <Intro />}
      <Navbar front={frontPage} />
      <div className="shell">
        {frontPage && <Masthead />}

        <nav ref={tabs} className="tabs" aria-label="Eras">
          <Link href="/" aria-current={!filtered ? "page" : undefined}>All</Link>
          {eras.map((e) => (
            <Link key={e} href={urlFor({ era: e })} aria-current={e === era ? "page" : undefined}>{e}</Link>
          ))}
        </nav>

        <main>
          {!data ? <WakeNotice status={status} retry={retry} /> : (
            <>
              {frontPage && data.daily && <LeadStory p={data.daily} />}

              <div className="section-head">
                {frontPage ? <h2>{title}</h2> : <h1>{title}</h1>}
                <span className="count">{data.result.total} {data.result.total === 1 ? "thinker" : "thinkers"}</span>
                {filtered ? <Link href="/" className="btn">Clear</Link> : (
                  <button className="btn" onClick={surpriseMe} disabled={surprise === "busy"}>
                    {surprise === "busy" ? "Choosing…" : surprise === "failed" ? "Try again" : "Surprise me"}
                  </button>
                )}
              </div>

              {data.result.data.length === 0 ? (
                <div className="notice">
                  <h2>Nobody here yet</h2>
                  <p>{q ? "Check the spelling, or search for an idea instead of a name." : "No thinkers are filed under this heading."}</p>
                  <Link href="/archive" className="btn">Browse all thinkers</Link>
                </div>
              ) : (
                <ul className="grid">
                  {data.result.data.map((p) => <PhilosopherCard key={p.id} p={p} />)}
                </ul>
              )}

              {pages > 1 && (
                <nav className="pager" aria-label="Pages">
                  {page > 1 ? <Link href={urlFor({ ...view, page: page - 1 })} className="btn">Previous</Link> : <span />}
                  <span>Page {page} of {pages}</span>
                  {page < pages ? <Link href={urlFor({ ...view, page: page + 1 })} className="btn">Next</Link> : <span />}
                </nav>
              )}

              {data.schools.length > 0 && (
                <section className="schools">
                  <h2>Browse by school</h2>
                  <ul>
                    {data.schools.map((s) => (
                      <li key={s}><Link href={urlFor({ school: s })} aria-current={s === school ? "page" : undefined}>{s}</Link></li>
                    ))}
                  </ul>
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

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export const getServerSideProps: GetServerSideProps = async ({ query, res }) => {
  const view: View = {
    q: one(query.q).trim(),
    era: one(query.era),
    school: one(query.school),
    page: Math.max(1, Math.trunc(Number(one(query.page))) || 1),
  };
  try {
    const initial = await loadHome(view);
    // Serve a recent copy while refreshing, so visitors rarely wait on a sleeping API.
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
    return { props: { initial, view } };
  } catch {
    res.statusCode = 503;
    return { props: { initial: null, view } };
  }
};
