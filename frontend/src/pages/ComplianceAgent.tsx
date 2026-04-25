import { useState } from "react";
import { api, type ComplianceResponse, type DocumentItem } from "../api/client";
import { DocumentSelect } from "../components/DocumentSelect";
import { StatusBadge } from "../components/StatusBadge";

type Props = {
  documents: DocumentItem[];
  onReport: (report: ComplianceResponse) => void;
};

export function ComplianceAgent({ documents, onReport }: Props) {
  const [target, setTarget] = useState<number[]>([]);
  const [references, setReferences] = useState<number[]>([]);
  const [result, setResult] = useState<ComplianceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!target[0] || references.length === 0) return;
    setLoading(true);
    setError("");
    try {
      const response = await api.compliance({ target_document_id: target[0], reference_document_ids: references });
      setResult(response);
      onReport(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Compliance review failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page">
      <section className="panel">
        <div className="panel-heading"><h2>Compliance Review Agent</h2></div>
        <DocumentSelect documents={documents} value={target} onChange={setTarget} multiple={false} label="Target document" />
        <DocumentSelect documents={documents} value={references} onChange={setReferences} label="Reference procedures, standards, or policies" />
        <button onClick={run} disabled={!target[0] || !references.length || loading}>{loading ? "Running local review..." : "Run review"}</button>
      </section>
      {error && <div className="error">{error}</div>}
      {result && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Findings</h2>
            <a className="button-link" href={result.markdown_url} target="_blank" rel="noreferrer">Export Markdown</a>
          </div>
          <p>{result.summary}</p>
          <table>
            <thead>
              <tr>
                <th>Risk</th>
                <th>Issue</th>
                <th>Source rule</th>
                <th>Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {result.findings.map((finding, index) => (
                <tr key={`${finding.issue}-${index}`}>
                  <td><StatusBadge label={finding.risk_level} tone={finding.risk_level === "high" ? "danger" : finding.risk_level === "medium" ? "warning" : "good"} /></td>
                  <td>{finding.issue}</td>
                  <td>{finding.source_rule}</td>
                  <td>{finding.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </section>
  );
}
