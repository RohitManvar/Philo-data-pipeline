import Link from "next/link";
import { useRouter } from "next/router";
import type { MouseEvent } from "react";

/** Pages opened since the last full load. Kept up to date by _app. */
export const moves = { count: 0 };

/** Returns to the previous page of this site, or the front page for visitors who landed here. */
export default function BackButton() {
  const router = useRouter();

  const goBack = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Moves within the app are counted; a full page load leaves a referrer instead.
    const cameFromHere = moves.count > 0 || document.referrer.startsWith(`${window.location.origin}/`);
    if (!cameFromHere) return; // follow the link home
    e.preventDefault();
    router.back();
  };

  return (
    <Link href="/" className="btn back" onClick={goBack}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Back
    </Link>
  );
}
