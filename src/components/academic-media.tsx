"use client";

import { useEffect, useId, useState } from "react";

export function CopyCodeButton({ code }: { code: string }) {
  const [status, setStatus] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Copy failed");
    }
  }

  return <button className="copy-code-button" type="button" onClick={() => void copy()} aria-label={status || "Copy code"}>{status || "Copy"}</button>;
}

export function MermaidDiagram({ source }: { source: string }) {
  const [resultState, setResultState] = useState<{ source: string; svg: string; error: string } | null>(null);
  const generatedId = useId();
  const diagramId = `academic-diagram-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    let active = true;

    async function renderDiagram() {
      try {
        const [{ default: mermaid }, { default: DOMPurify }] = await Promise.all([
          import("mermaid"),
          import("dompurify"),
        ]);
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
        const result = await mermaid.render(diagramId, source);
        if (active) setResultState({ source, svg: DOMPurify.sanitize(result.svg, { USE_PROFILES: { svg: true } }), error: "" });
      } catch {
        if (active) setResultState({ source, svg: "", error: "This diagram could not be rendered. Check its Mermaid syntax." });
      }
    }

    void renderDiagram();
    return () => { active = false; };
  }, [diagramId, source]);

  const currentResult = resultState?.source === source ? resultState : null;
  if (currentResult?.error) return <p className="diagram-error" role="status">{currentResult.error}</p>;
  if (!currentResult?.svg) return <p className="diagram-loading" role="status">Rendering diagram…</p>;
  return <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: currentResult.svg }} />;
}
