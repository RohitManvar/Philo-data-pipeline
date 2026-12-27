import { Fragment } from "react";

const THINKERS = ["Socrates", "Plato", "Aristotle"];

/** The opening animation. Hidden unless INTRO_SCRIPT starts it; all timing is in globals.css. */
export default function Intro() {
  return (
    <div className="intro">
      <button type="button" className="btn intro-skip">Skip</button>
      <div className="intro-stage">
        <p className="intro-name" aria-hidden="true">Enl<i>y</i>ghten</p>
        <div className="intro-row" aria-hidden="true">
          {THINKERS.map((name, i) => (
            <Fragment key={name}>
              {i > 0 && <span className="intro-link">taught</span>}
              <figure>
                {/* Details from Raphael's "The School of Athens" (public domain). */}
                <div><img src={`/intro/${name.toLowerCase()}.webp`} alt="" width={480} height={600} loading="lazy" /></div>
                <figcaption>{name}</figcaption>
              </figure>
            </Fragment>
          ))}
        </div>
        <div className="intro-says">
          <p>Meet history&rsquo;s great thinkers.</p>
          <p>See who shaped whom.</p>
          <p>Read about a new one every day.</p>
        </div>
      </div>
    </div>
  );
}
