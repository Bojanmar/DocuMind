import { useEffect, useState } from "react";
import { api, type DocumentItem, type WritingResponse } from "../api/client";
import { DocumentSelect } from "../components/DocumentSelect";

const TASKS = [
  "summary",
  "responsibilities",
  "deadlines",
  "obligations",
  "formal_rewrite",
  "email",
  "meeting_note",
  "translate_en",
  "translate_sr",
  "translate_ru",
  "executive_summary"
];

type Props = { documents: DocumentItem[] };

export function WritingAgent({ documents }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [taskType, setTaskType] = useState(TASKS[0]);
  const [instruction, setInstruction] = useState("");
  const [result, setResult] = useState<WritingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selected[0] && documents[0]) {
      setSelected([documents[0].id]);
    }
  }, [documents, selected]);

  async function generate() {
    if (!selected[0]) return;
    setLoading(true);
    setError("");
    try {
      setResult(await api.writing({ document_id: selected[0], task_type: taskType, custom_instruction: instruction || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Writing task failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page">
      <section className="panel">
        <div className="panel-heading"><h2>Document Writing Agent</h2></div>
        <DocumentSelect documents={documents} value={selected} onChange={setSelected} multiple={false} label="Document" />
        <label className="field">
          <span>Task</span>
          <select value={taskType} onChange={(event) => setTaskType(event.target.value)}>
            {TASKS.map((task) => <option key={task} value={task}>{task.replace(/_/g, " ")}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Custom instruction</span>
          <textarea value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="Optional additional guidance" />
        </label>
        <button onClick={generate} disabled={!selected[0] || loading}>{loading ? "Generating locally..." : "Generate"}</button>
      </section>
      {error && <div className="error">{error}</div>}
      {result && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Output</h2>
            <div className="actions">
              <button className="secondary" onClick={() => navigator.clipboard.writeText(result.output_text)}>Copy</button>
              <a className="button-link" href={result.markdown_url} target="_blank" rel="noreferrer">Export Markdown</a>
            </div>
          </div>
          <pre className="output">{result.output_text}</pre>
        </section>
      )}
    </section>
  );
}
