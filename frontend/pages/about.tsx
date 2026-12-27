import Head from "next/head";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function AboutPage() {
  return (
    <>
      <Head>
        <title>About — Enlyghten</title>
        <meta name="description" content="About Enlyghten — a newspaper-style encyclopedia of philosophy." />
      </Head>

      <Navbar />
      <div className="shell">

        <div className="page-head">
          <h1>About</h1>
          <p>A daily broadsheet for the life of the mind.</p>
        </div>

        <div className="about">
          <div className="prose">
            <h2>The Mission</h2>
            <p>
              Enlyghten began as a simple question: what if philosophy were as accessible as a morning
              newspaper? Not watered down — stripped of jargon, yes, but not stripped of weight.
              The ideas here are the same ones that kept Socrates up at night and sent Nietzsche
              to his typewriter at dawn. We&rsquo;ve simply laid them flat on the page, in ink,
              as a broadsheet.
            </p>
            <p>
              Every thinker in this archive shaped the way human beings understand themselves and
              their world. Whether you arrive here chasing a name from a lecture or a rabbit hole
              opened by an idle afternoon, you leave knowing something true.
            </p>

            <h2>The Design</h2>
            <p>
              The newspaper format is deliberate. Philosophy is not a museum exhibit — it is
              living argument, still in progress. The broadsheet layout, the masthead, the
              column rules: these are the visual language of ideas in circulation, ideas that expect
              a reader rather than a viewer.
            </p>
            <p>
              The typeface is Old Standard TT for display, Source Serif 4 for body — both chosen
              for their long association with scholarly printing.
            </p>

            <h2>The Data</h2>
            <p>
              Biographies and portraits come from Wikipedia; dates, schools and influences come from
              Wikidata. A Python pipeline collects them every two days, checks their quality and
              stores them in PostgreSQL. The thinkers it always covers are chosen by hand.
            </p>

            <blockquote>
              &ldquo;I&rsquo;m exerting myself to escape the same mind that traps me.&rdquo;
              <cite>rohyt</cite>
            </blockquote>
          </div>

          <aside>
            <h2>The masthead</h2>
            <dl>
              <div><dt>Editor and developer</dt><dd>Rohit Manvar</dd></div>
              <div><dt>Source</dt><dd>Wikipedia and Wikidata</dd></div>
              <div><dt>Built with</dt><dd>Python, PostgreSQL, FastAPI and Next.js</dd></div>
              <div><dt>Code</dt><dd><a href="https://github.com/RohitManvar/Philo-data-pipeline">Philo-data-pipeline on GitHub</a></dd></div>
            </dl>
          </aside>
        </div>

        <Footer />
      </div>
    </>
  );
}
