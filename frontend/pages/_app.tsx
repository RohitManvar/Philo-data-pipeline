import "../styles/globals.css";
import { moves } from "../components/BackButton";
import type { AppProps } from "next/app";
import { Inter, Old_Standard_TT, Source_Serif_4 } from "next/font/google";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { SessionProvider } from "next-auth/react";

const display = Old_Standard_TT({ subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"] });
const serif = Source_Serif_4({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });
const sans = Inter({ subsets: ["latin", "latin-ext"] });

export default function App({ Component, pageProps: { session, ...pageProps } }: AppProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const start = () => setLoading(true);
    const stop = () => setLoading(false);
    const done = () => { moves.count += 1; stop(); };
    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", done);
    router.events.on("routeChangeError", stop);
    return () => {
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", done);
      router.events.off("routeChangeError", stop);
    };
  }, [router.events]);

  return (
    <SessionProvider session={session}>
      <style jsx global>{`
        :root {
          --display: ${display.style.fontFamily}, Georgia, serif;
          --serif: ${serif.style.fontFamily}, Georgia, serif;
          --sans: ${sans.style.fontFamily}, system-ui, sans-serif;
        }
      `}</style>
      {loading && <div className="route-bar" />}
      <Component {...pageProps} />
    </SessionProvider>
  );
}
