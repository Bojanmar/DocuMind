import type { Health } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

type Props = { health?: Health };

export function Settings({ health }: Props) {
  return (
    <section className="page">
      <section className="panel">
        <div className="panel-heading"><h2>Settings</h2></div>
        <div className="settings-grid">
          <span>Ollama base URL</span>
          <strong>http://localhost:11434</strong>
          <span>Ollama model</span>
          <strong>{health?.ollama_model ?? "llama3.1"}</strong>
          <span>Embedding model</span>
          <strong>{health?.embedding_model ?? "sentence-transformers/all-MiniLM-L6-v2"}</strong>
          <span>Database status</span>
          <StatusBadge label={health?.database ?? "unknown"} tone={health?.database === "connected" ? "good" : "danger"} />
          <span>pgvector extension</span>
          <StatusBadge label={health?.pgvector ? "available" : "missing"} tone={health?.pgvector ? "good" : "warning"} />
          <span>Ollama status</span>
          <StatusBadge label={health?.ollama ?? "unknown"} tone={health?.ollama === "running" ? "good" : "warning"} />
        </div>
      </section>
      {health?.ollama !== "running" && (
        <div className="warning">Ollama is not reachable. Start Ollama and run: ollama pull {health?.ollama_model ?? "llama3.1"}</div>
      )}
      {!health?.pgvector && (
        <div className="warning">pgvector is missing. Start the bundled PostgreSQL container or enable the vector extension manually.</div>
      )}
    </section>
  );
}
