import { ContributionForm } from "@/components/contribution-form";
import Link from "next/link";

export default function ContributePage() {
  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><span>Contribute</span><h1>Share with the community</h1><p>Help students find reliable academic information and learning resources.</p></div></section>
      <section className="container page-content form-layout">
        <div className="form-intro"><span className="eyebrow">Community contributions</span><h2>Every useful resource helps another student.</h2><p>Share study materials, past questions, campus updates, or corrections. Our team reviews submissions before anything appears publicly.</p><div className="source-note"><strong>Share responsibly</strong><p>Only submit material you created or have permission to share. For third-party information, include the original source.</p></div></div>
        <ContributionForm />
      </section>
    </main>
  );
}
