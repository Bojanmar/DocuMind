import { useState } from "react";
import { api, type DocumentItem } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

type Props = {
  documents: DocumentItem[];
  refresh: () => Promise<void>;
};

export function Documents({ documents, refresh }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  async function upload() {
    if (!file) return;
    setLoading("Uploading document...");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      if (documentType) form.append("document_type", documentType);
      if (description) form.append("description", description);
      await api.upload(form);
      setFile(null);
      setDocumentType("");
      setDescription("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading("");
    }
  }

  async function index(id: number) {
    setLoading("Indexing document locally...");
    setError("");
    try {
      await api.indexDocument(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Indexing failed");
    } finally {
      setLoading("");
    }
  }

  async function remove(id: number) {
    setLoading("Deleting document...");
    setError("");
    try {
      await api.deleteDocument(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setLoading("");
    }
  }

  return (
    <section className="page">
      <section className="panel">
        <div className="panel-heading">
          <h2>Upload document</h2>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>PDF, DOCX, or TXT</span>
            <input type="file" accept=".pdf,.docx,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="field">
            <span>Document type</span>
            <input value={documentType} onChange={(event) => setDocumentType(event.target.value)} placeholder="Procedure, contract, policy" />
          </label>
          <label className="field field-wide">
            <span>Description</span>
            <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Internal reference notes" />
          </label>
        </div>
        <button onClick={upload} disabled={!file || Boolean(loading)}>Upload</button>
      </section>

      {loading && <div className="notice">{loading}</div>}
      {error && <div className="error">{error}</div>}

      <section className="panel">
        <div className="panel-heading">
          <h2>Documents</h2>
        </div>
        <table>
          <thead>
            <tr>
              <th>Filename</th>
              <th>Type</th>
              <th>Status</th>
              <th>Chunks</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td>{document.filename}</td>
                <td>{document.document_type || document.file_type}</td>
                <td><StatusBadge label={document.status} tone={document.status === "indexed" ? "good" : document.status === "error" ? "danger" : "neutral"} /></td>
                <td>{document.chunk_count}</td>
                <td className="actions">
                  <button onClick={() => index(document.id)} disabled={Boolean(loading)}>Index</button>
                  <button className="secondary" onClick={() => remove(document.id)} disabled={Boolean(loading)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
