import Head from "next/head";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function TermsPage() {
  return (
    <>
      <Head><title>Terms of Use — Enlyghten</title></Head>
      <Navbar />
      <div className="shell">

        <div className="page-head">
          <h1>Terms of Use</h1>
          <p>The rules of the readership</p>
        </div>

        <article className="prose">
              <p><b>Last updated: May 2026</b></p>

              <p>By using Enlyghten you agree to these terms. If you do not agree, please do not use the service.</p>

              <h2>Use of the Service</h2>
              <p>Enlyghten is a free, personal project providing a curated encyclopedia of philosophical thought. You may use it for personal, non-commercial reading and research.</p>
              <p>You may not scrape, reproduce, or redistribute the content of this site in bulk without permission.</p>

              <h2>User Accounts</h2>
              <p>Accounts are created via Google OAuth. You are responsible for maintaining the security of your Google account. We are not liable for any loss resulting from unauthorised access to your account.</p>

              <h2>Availability</h2>
              <p>Enlyghten is provided &ldquo;as is&rdquo; without any guarantees of uptime or availability. We reserve the right to modify or discontinue the service at any time.</p>

              <h2>Changes to These Terms</h2>
              <p>We may update these terms from time to time. Continued use of the service after changes constitutes acceptance of the new terms.</p>

              <h2>Contact</h2>
              <p>Questions? Email <a href="mailto:rohitmanvar.dev@gmail.com">rohitmanvar.dev@gmail.com</a></p>
            </article>

        <Footer />
      </div>
    </>
  );
}
