import { SearchPanel } from "@/components/search-panel";
import Link from "next/link";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><span>Search</span><h1>Search the community</h1><p>Find campuses, programmes, study resources, notices, and opportunities.</p></div></section>
      <section className="container page-content"><SearchPanel initialQuery={q} /></section>
    </main>
  );
}
