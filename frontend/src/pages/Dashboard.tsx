import type { ComplianceResponse, DocumentItem, Health } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

type Props = {
  documents: DocumentItem[];
  health?: Health;
  reports: ComplianceResponse[];
};

export function Dashboard({ documents, health, reports }: Props) {
  const indexed = documents.filter((document) => document.status === "indexed").length;
  const recent = documents.slice(0, 5);

  return (
    <section className="page">
      <div className="metric-grid">
        <div className="metric">
          <span>Total documents</span>
          <strong>{documents.length}</strong>
        </div>
        <div className="metric">
          <span>Indexed documents</span>
          <strong>{indexed}</strong>
        </div>
        <div className="metric">
          <span>Compliance reports</span>
          <strong>{reports.length}</strong>
        </div>
        <div className="metric">
          <span>Local model</span>
          <strong>{health?.ollama_model ?? "llama3.1"}</strong>
        </div>
      </div>

      <div className="notice">
        <strong>Local-first processing:</strong> documents, chunks, embeddings, prompts, and answers remain in this local environment.
      </div>

      <div className="grid-two">
        <section className="panel">
          <div className="panel-heading">
            <h2>System status</h2>
          </div>
          <div className="status-list">
            <span>Database</span>
            <StatusBadge label={health?.database ?? "unknown"} tone={health?.database === "connected" ? "good" : "danger"} />
            <span>pgvector</span>
            <StatusBadge label={health?.pgvector ? "available" : "missing"} tone={health?.pgvector ? "good" : "warning"} />
            <span>Ollama</span>
            <StatusBadge label={health?.ollama ?? "unknown"} tone={health?.ollama === "running" ? "good" : "warning"} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <h2>Recent uploads</h2>
          </div>
          <table>
            <thead>
              <tr>
                <th>Document</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((document) => (
                <tr key={document.id}>
                  <td>{document.filename}</td>
                  <td>{document.status}</td>
                </tr>
              ))}
              {!recent.length && (
                <tr>
                  <td colSpan={2}>No documents uploaded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </section>
  );
}
