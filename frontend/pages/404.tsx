import Head from "next/head";
import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function NotFound() {
  return (
    <>
      <Head><title>Page not found — Enlyghten</title></Head>
      <Navbar />
      <div className="shell">
        <main className="notice">
          <h1>Lost in thought</h1>
          <p>There is no page at this address. The philosopher you want may be filed under another name.</p>
          <Link href="/archive" className="btn btn-solid">Browse all thinkers</Link>
        </main>
        <Footer />
      </div>
    </>
  );
}
