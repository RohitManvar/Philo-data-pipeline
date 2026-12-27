import type { WakeStatus } from "../hooks/useWaking";

/** Shown in place of content while the API wakes up, or if it never does. */
export default function WakeNotice({ status, retry }: { status: WakeStatus; retry: () => void }) {
  return (
    <div className="notice" role="status">
      {status === "waking" ? (
        <>
          <div className="notice-bar" />
          <h2>Setting the type&hellip;</h2>
          <p>The archive sleeps when nobody is reading. It can take up to a minute to wake.</p>
        </>
      ) : (
        <>
          <h2>The archive isn&rsquo;t answering</h2>
          <p>Wait a moment, then try again.</p>
          <button className="btn" onClick={retry}>Try again</button>
        </>
      )}
    </div>
  );
}
