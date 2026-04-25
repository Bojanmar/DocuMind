import { useState } from "react";
import { api, type DocumentItem, type QAResponse } from "../api/client";
import { DocumentSelect } from "../components/DocumentSelect";

type Props = { documents: DocumentItem[] };

export function QAAgent({ documents }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<QAResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      setResult(await api.qa({ question, document_ids: selected.length ? selected : undefined, top_k: 5 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Question failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page">
      <section className="panel">
        <div className="panel-heading"><h2>Document Q&A Agent</h2></div>
        <DocumentSelect documents={documents} value={selected} onChange={setSelected} label="Documents (leave empty for all)" />
        <label className="field">
          <span>Question</span>
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="How many vacation days do I have according to my employment contract?" />
        </label>
        <button onClick={ask} disabled={!question || loading}>{loading ? "Asking local model..." : "Ask"}</button>
      </section>
      {error && <div className="error">{error}</div>}
      {result && (
        <section className="panel">
          <div className="panel-heading"><h2>Answer</h2></div>
          <div className="output">{result.answer}</div>
          <p className="muted">{result.confidence_note}</p>
          <h3>Source excerpts</h3>
          {result.sources.map((source) => (
            <article className="excerpt" key={source.id}>
              <strong>{source.document_filename}</strong>
              <span>Page {source.page_number ?? "n/a"} · Similarity {source.similarity?.toFixed(2) ?? "n/a"}</span>
              <p>{source.content}</p>
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
