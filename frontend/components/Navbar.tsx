import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { initials } from "./Portrait";
import SearchBox from "./SearchBox";
import ThemeToggle from "./ThemeToggle";

function UserMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { asPath } = useRouter();

  useEffect(() => { setOpen(false); }, [asPath]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user" ref={ref}>
      <button className="avatar" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen((v) => !v)}>
        {initials(name)}
      </button>
      {open && (
        <div className="user-menu">
          <Link href="/profile">Your profile</Link>
          <button onClick={() => signOut({ callbackUrl: "/" })}>Sign out</button>
        </div>
      )}
    </div>
  );
}

/** On the front page the masthead is the logo, so the small one waits until it scrolls away. */
function usePastMasthead() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const onScroll = () => setPast(window.scrollY > 200);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return past;
}

export default function Navbar({ front = false }: { front?: boolean }) {
  const past = usePastMasthead();
  const { data: session, status } = useSession();
  const user = session?.user;

  return (
    <header className="bar">
      <div className="bar-inner">
        <Link href="/" className="wordmark" aria-label="Enlyghten front page" style={{ visibility: front && !past ? "hidden" : undefined }}>Enl<i>y</i>ghten</Link>
        <SearchBox />
        <nav className="bar-nav" aria-label="Main">
          <Link href="/archive">All thinkers</Link>
          <Link href="/about" className="wide-only">About</Link>
          <ThemeToggle />
          {user ? <UserMenu name={user.name || user.email || "Reader"} />
            : <Link href="/signin" style={{ visibility: status === "loading" ? "hidden" : undefined }}>Sign in</Link>}
        </nav>
      </div>
    </header>
  );
}
