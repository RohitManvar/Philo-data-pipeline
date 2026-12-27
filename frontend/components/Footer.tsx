import Link from "next/link";
import { replayIntro } from "../lib/intro";

export default function Footer() {
  return (
    <footer className="footer">
      <Link href="/" className="wordmark">Enl<i>y</i>ghten</Link>
      <nav aria-label="Footer">
        <Link href="/archive">All thinkers</Link>
        <Link href="/about">About</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <button type="button" className="footer-intro" onClick={replayIntro}>Watch the intro</button>
      </nav>
      <p>
        Biographies adapted from <a href="https://en.wikipedia.org">Wikipedia</a> under{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
      </p>
    </footer>
  );
}
