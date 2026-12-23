import Link from "next/link";

export function InfoPage({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><span>{title}</span><h1>{title}</h1><p>{description}</p></div></section>
      <article className="container policy-content">{children}</article>
    </main>
  );
}
