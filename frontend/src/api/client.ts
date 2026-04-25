export type DocumentItem = {
  id: number;
  filename: string;
  file_type: string;
  uploaded_at: string;
  document_type?: string | null;
  description?: string | null;
  status: string;
  chunk_count: number;
};

export type Health = {
  status: string;
  database: string;
  pgvector: boolean;
  ollama: string;
  ollama_model: string;
  embedding_model: string;
  local_only: boolean;
};

export type Chunk = {
  id: number;
  document_id: number;
  document_filename?: string | null;
  chunk_index: number;
  page_number?: number | null;
  section_title?: string | null;
  content: string;
  similarity?: number | null;
};

export type QAResponse = {
  answer: string;
  sources: Chunk[];
  confidence_note: string;
};

export type ComplianceFinding = {
  issue: string;
  risk_level: "low" | "medium" | "high";
  source_rule: string;
  recommendation: string;
};

export type ComplianceResponse = {
  report_id: number;
  summary: string;
  findings: ComplianceFinding[];
  markdown_url: string;
};

export type WritingResponse = {
  output_id: number;
  task_type: string;
  output_text: string;
  markdown_url: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    let message = response.statusText;
    const body = await response.text();
    if (body) {
      try {
        const data = JSON.parse(body);
        message = data.detail || message;
      } catch {
        message = body;
      }
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<Health>("/api/health"),
  documents: () => request<DocumentItem[]>("/api/documents"),
  upload: (formData: FormData) =>
    request<DocumentItem>("/api/documents/upload", { method: "POST", body: formData }),
  indexDocument: (id: number) =>
    request<DocumentItem>(`/api/documents/${id}/index`, { method: "POST" }),
  deleteDocument: (id: number) =>
    request<{ deleted: boolean }>(`/api/documents/${id}`, { method: "DELETE" }),
  qa: (payload: { question: string; document_ids?: number[]; top_k: number }) =>
    request<QAResponse>("/api/agents/qa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
  compliance: (payload: { target_document_id: number; reference_document_ids: number[] }) =>
    request<ComplianceResponse>("/api/agents/compliance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
  writing: (payload: { document_id: number; task_type: string; custom_instruction?: string }) =>
    request<WritingResponse>("/api/agents/writing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
};
