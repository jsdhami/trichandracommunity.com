"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type SearchResult = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  section: string;
};

export function SearchPanel({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [resultState, setResultState] = useState<{ query: string; results: SearchResult[]; loading: boolean; error: string }>({
    query: "",
    results: [],
    loading: false,
    error: "",
  });

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setResultState({ query: trimmed, results: [], loading: true, error: "" });
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search is temporarily unavailable.");
        const payload = (await response.json()) as { results: SearchResult[] };
        setResultState({ query: trimmed, results: payload.results, loading: false, error: "" });
      } catch (caught) {
        if (caught instanceof Error && caught.name !== "AbortError") {
          setResultState({ query: trimmed, results: [], loading: false, error: caught.message });
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const normalizedQuery = query.trim();
  const currentState = resultState.query === normalizedQuery;
  const loading = !!normalizedQuery && (!currentState || resultState.loading);
  const results = currentState ? resultState.results : [];
  const error = currentState ? resultState.error : "";

  return (
    <div>
      <form className="directory-search-form" action="/search" method="get">
        <label className="directory-search">
          <Search size={20} aria-hidden="true" />
          <input name="q" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search campuses, programmes, resources..." aria-label="Search academic content" />
        </label>
        <button className="directory-search-submit" type="submit">Search</button>
      </form>
      <p className="search-hint">{query.trim() ? loading ? "Searching..." : `${results.length} results` : "Start typing to search across the community."}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!!results.length && (
        <div className="catalog-grid search-results">
          {results.map((result) => (
            <Link className="catalog-card" href={`/${result.section}/${result.slug}`} key={`${result.section}-${result.slug}`}>
              <span className="catalog-category">{result.category}</span>
              <h2>{result.title}</h2>
              <p>{result.summary}</p>
              <span className="catalog-link">View details <span>→</span></span>
            </Link>
          ))}
        </div>
      )}
      {!loading && query.trim() && !results.length && !error && <div className="empty-state"><h2>No matches yet</h2><p>Try a different search term, such as “campus” or “BSc”.</p></div>}
    </div>
  );
}
