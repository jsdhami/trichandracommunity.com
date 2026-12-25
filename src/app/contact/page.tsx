import { ContributionForm } from "@/components/contribution-form";
import Link from "next/link";

export default function ContactPage() {
  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><span>Contact</span><h1>Contact the community</h1><p>Reach out to share reliable academic information, resources, or corrections.</p></div></section>
      <section className="container page-content form-layout">
        <div className="form-intro"><span className="eyebrow">Contact &amp; contributions</span><h2>Every useful resource helps another student.</h2><p>Share study materials, past questions, campus updates, or corrections. Our team reviews submissions before anything appears publicly.</p><div className="source-note"><strong>Share responsibly</strong><p>Only submit material you created or have permission to share. For third-party information, include the original source.</p></div></div>
        <ContributionForm />
      </section>
    </main>
  );
}
