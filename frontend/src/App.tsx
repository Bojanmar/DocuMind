import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  Circle,
  Cpu,
  FileText,
  Files,
  HardDrive,
  Loader2,
  Menu,
  MessageSquarePlus,
  MoreHorizontal,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  User,
} from "lucide-react";
import { api, type Chunk, type DocumentItem, type Health } from "@/api/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Mode = "qa" | "write" | "compliance";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Chunk[];
};

const WRITING_TASKS = [
  { value: "summary", label: "Summary" },
  { value: "executive_summary", label: "Executive summary" },
  { value: "responsibilities", label: "Responsibilities" },
  { value: "deadlines", label: "Deadlines" },
  { value: "obligations", label: "Obligations" },
  { value: "formal_rewrite", label: "Formal rewrite" },
  { value: "email", label: "Email" },
  { value: "meeting_note", label: "Meeting note" },
  { value: "translate_en", label: "Translate EN" },
  { value: "translate_sr", label: "Translate SR" },
  { value: "translate_ru", label: "Translate RU" },
];

const PROMPT_SUGGESTIONS = [
  "Summarize this document",
  "Find annual leave rules",
  "Extract obligations",
];

function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function statusTone(status: string) {
  if (status === "indexed") return "success";
  if (status === "error") return "destructive";
  return "secondary";
}

export function App() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<number[]>([]);
  const [health, setHealth] = useState<Health | undefined>();
  const [mode, setMode] = useState<Mode>("qa");
  const [taskType, setTaskType] = useState("executive_summary");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState("");
  const [description, setDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const indexedDocuments = useMemo(
    () => documents.filter((document) => document.status === "indexed"),
    [documents]
  );

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return documents;
    return documents.filter((document) =>
      [document.filename, document.document_type, document.description, document.status]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [documents, searchQuery]);

  const selectedIndexedDocuments = useMemo(
    () => indexedDocuments.filter((document) => selectedDocumentIds.includes(document.id)),
    [indexedDocuments, selectedDocumentIds]
  );

  const activeWritingDocument = selectedIndexedDocuments[0] ?? indexedDocuments[0];
  const isReady = health?.database === "connected" && health.pgvector && health.ollama === "running";
  const usingHeavyModel = Boolean(health?.ollama_model?.includes("llama3.1"));

  async function refresh() {
    try {
      const [healthData, documentsData] = await Promise.all([api.health(), api.documents()]);
      setHealth(healthData);
      setDocuments(documentsData);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Backend is not reachable");
    }
  }

  useEffect(() => {
    document.documentElement.classList.add("dark");
    void refresh();
  }, []);

  useEffect(() => {
    if (!selectedDocumentIds.length && indexedDocuments[0]) {
      setSelectedDocumentIds([indexedDocuments[0].id]);
    }
  }, [indexedDocuments, selectedDocumentIds.length]);

  function resetChat() {
    setError("");
    setMessages([]);
  }

  function toggleDocument(id: number) {
    setSelectedDocumentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  async function uploadDocument() {
    if (!file) return;
    setBusy("Uploading document...");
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
      if (fileInputRef.current) fileInputRef.current.value = "";
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy("");
    }
  }

  async function indexDocument(id: number) {
    setBusy("Indexing document...");
    setError("");
    try {
      await api.indexDocument(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Indexing failed");
    } finally {
      setBusy("");
    }
  }

  async function deleteDocument(id: number) {
    setBusy("Deleting document...");
    setError("");
    try {
      await api.deleteDocument(id);
      setSelectedDocumentIds((current) => current.filter((item) => item !== id));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy("");
    }
  }

  async function submitPrompt(input = prompt) {
    const trimmedPrompt = input.trim();
    if (!trimmedPrompt || busy) return;

    if (mode === "write" && !activeWritingDocument) {
      setError("Index at least one document before generating a writing output.");
      return;
    }

    setPrompt("");
    setError("");
    setBusy(mode === "write" ? "Drafting..." : mode === "compliance" ? "Reviewing..." : "Thinking...");
    setMessages((items) => [...items, { id: newId(), role: "user", content: trimmedPrompt }]);

    try {
      if (mode === "qa" || mode === "compliance") {
        const question =
          mode === "compliance"
            ? `Run a compliance-style review for this request: ${trimmedPrompt}`
            : trimmedPrompt;
        const response = await api.qa({
          question,
          document_ids: selectedDocumentIds.length ? selectedDocumentIds : undefined,
          top_k: 3,
        });
        setMessages((items) => [
          ...items,
          {
            id: newId(),
            role: "assistant",
            content: `${response.answer}\n\n${response.confidence_note}`,
            sources: response.sources,
          },
        ]);
      } else {
        const response = await api.writing({
          document_id: activeWritingDocument.id,
          task_type: taskType,
          custom_instruction: trimmedPrompt,
        });
        setMessages((items) => [...items, { id: newId(), role: "assistant", content: response.output_text }]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Agent request failed";
      setError(message);
      setMessages((items) => [...items, { id: newId(), role: "assistant", content: message }]);
    } finally {
      setBusy("");
    }
  }

  const uploadPanel = (
    <div className="space-y-2">
      <Label
        htmlFor="file"
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/80 bg-muted/20 px-3 py-4 text-center transition-colors hover:bg-muted/40"
      >
        <UploadCloud className="h-5 w-5 text-muted-foreground" />
        <span className="max-w-full truncate text-sm font-medium">
          {file ? file.name : "Drop or choose a document"}
        </span>
        <span className="text-xs text-muted-foreground">PDF, DOCX, TXT</span>
      </Label>
      <Input
        id="file"
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <div className="grid grid-cols-2 gap-2">
        <Input value={documentType} onChange={(event) => setDocumentType(event.target.value)} placeholder="Type" />
        <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Notes" />
      </div>
      <Button className="w-full" onClick={uploadDocument} disabled={!file || Boolean(busy)}>
        <UploadCloud className="h-4 w-4" />
        Upload
      </Button>
    </div>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-zinc-950/80">
      <div className="flex h-14 items-center justify-between px-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">DocuMind Agent</div>
            <div className="truncate text-xs text-muted-foreground">Private document assistant</div>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={() => void refresh()} disabled={Boolean(busy)}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-3 px-3 pb-3">
        <Button className="w-full justify-start" variant="secondary" onClick={resetChat}>
          <MessageSquarePlus className="h-4 w-4" />
          New chat
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search documents"
            className="pl-9"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Documents</span>
          <Badge variant="secondary">{filteredDocuments.length}</Badge>
        </div>
        <div className="space-y-2">
          {filteredDocuments.map((document) => {
            const indexed = document.status === "indexed";
            const selected = selectedDocumentIds.includes(document.id);
            return (
              <div
                key={document.id}
                className={cn(
                  "group rounded-lg border bg-card/50 p-2.5 transition-colors hover:bg-accent/70",
                  selected && "ring-1 ring-primary/60"
                )}
              >
                <button
                  type="button"
                  className="flex w-full items-start gap-2 text-left"
                  onClick={() => indexed && toggleDocument(document.id)}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{document.filename}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant={statusTone(document.status)}>{document.status}</Badge>
                      <span className="text-xs text-muted-foreground">{document.chunk_count} chunks</span>
                    </div>
                  </div>
                  {selected && <Check className="mt-1 h-4 w-4 text-primary" />}
                </button>

                <div className="mt-2 flex items-center justify-between">
                  {!indexed ? (
                    <Button size="sm" variant="secondary" onClick={() => void indexDocument(document.id)} disabled={Boolean(busy)}>
                      Index now
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Ready for chat</span>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" className="h-7 w-7">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem disabled={indexed || Boolean(busy)} onClick={() => void indexDocument(document.id)}>
                        Index
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSearchQuery(document.filename)}>Details</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" disabled={Boolean(busy)} onClick={() => void deleteDocument(document.id)}>
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t p-3">{uploadPanel}</div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-950 text-foreground">
      <aside className="hidden w-[300px] shrink-0 border-r lg:block">{sidebar}</aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background/85 px-3 backdrop-blur lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button className="lg:hidden" variant="ghost" size="icon">
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent className="p-0">{sidebar}</SheetContent>
            </Sheet>
            <div className="hidden h-8 w-8 items-center justify-center rounded-md border bg-card lg:flex">
              <Bot className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold">Document Chat</h1>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Circle className={cn("h-2 w-2 fill-current", health?.ollama === "running" ? "text-emerald-500" : "text-red-500")} />
                  {health?.ollama_model ?? "Ollama"}
                </span>
                <span className="hidden items-center gap-1 sm:flex">
                  <Circle className={cn("h-2 w-2 fill-current", health?.pgvector ? "text-emerald-500" : "text-red-500")} />
                  pgvector
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={isReady ? "success" : "secondary"} className="gap-1">
              <ShieldCheck className="h-3 w-3" />
              Local
            </Badge>
            <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
              <Cpu className="h-3 w-3" />
              CPU
            </Badge>
            {usingHeavyModel && (
              <Badge variant="outline" className="hidden border-amber-500/40 text-amber-300 md:inline-flex">
                High CPU model
              </Badge>
            )}
          </div>
        </header>

        <section className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 lg:px-6">
            {!messages.length && !busy ? (
              <div className="mx-auto flex min-h-[45vh] max-w-2xl flex-col items-center justify-center text-center">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border bg-card">
                  <Files className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight">Ask your private documents</h2>
                <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                  Select indexed files on the left, then ask questions, draft summaries, or inspect obligations using your local model.
                </p>
                <div className="mt-6 grid w-full gap-2 sm:grid-cols-3">
                  {PROMPT_SUGGESTIONS.map((suggestion) => (
                    <Button key={suggestion} variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" onClick={() => setPrompt(suggestion)}>
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <article key={message.id} className={cn("group flex gap-4", message.role === "user" && "justify-end")}>
                  {message.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-card">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div className={cn("max-w-[82%]", message.role === "assistant" && "max-w-[760px] flex-1")}>
                    <div
                      className={cn(
                        "text-sm leading-6",
                        message.role === "user"
                          ? "rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-sm"
                          : "px-1 py-1 text-card-foreground"
                      )}
                    >
                      <div className="whitespace-pre-wrap">{message.content}</div>
                      {message.sources?.length ? (
                        <details className="mt-4 rounded-xl border bg-card/70 p-3">
                          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium">
                            <span className="inline-flex items-center gap-2">
                              <HardDrive className="h-3.5 w-3.5" />
                              {message.sources.length} sources
                            </span>
                            <ChevronDown className="h-3.5 w-3.5" />
                          </summary>
                          <div className="mt-3 grid gap-2">
                            {message.sources.map((source) => (
                              <div key={source.id} className="rounded-lg border bg-background p-2.5 text-xs text-muted-foreground">
                                <div className="mb-1 truncate font-medium text-foreground">
                                  {source.document_filename} / page {source.page_number ?? "n/a"}
                                </div>
                                <div className="line-clamp-3">{source.content}</div>
                              </div>
                            ))}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  </div>
                  {message.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-card">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </article>
              ))
            )}
            {busy && (
              <article className="flex gap-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-card">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  {busy}
                </div>
              </article>
            )}
          </div>
        </section>

        <footer className="sticky bottom-0 border-t bg-background/95 px-4 py-4 backdrop-blur">
          <div className="mx-auto w-full max-w-4xl space-y-3">
            {error && (
              <Alert variant="destructive" className="py-2">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-wrap gap-2">
              {selectedIndexedDocuments.map((document) => (
                <Badge key={document.id} variant="secondary" className="max-w-56 gap-1 truncate">
                  <Paperclip className="h-3 w-3 shrink-0" />
                  <span className="truncate">{document.filename}</span>
                </Badge>
              ))}
            </div>

            <Card className="overflow-hidden rounded-2xl border-zinc-800 bg-card shadow-2xl">
              <CardContent className="p-0">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-3 py-2">
                  <Tabs value={mode} onValueChange={(value) => setMode(value as Mode)}>
                    <TabsList className="h-8 rounded-xl">
                      <TabsTrigger value="qa" className="h-6 px-3">Ask</TabsTrigger>
                      <TabsTrigger value="write" className="h-6 px-3">Write</TabsTrigger>
                      <TabsTrigger value="compliance" className="h-6 px-3">Compliance</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  {mode === "write" && (
                    <select
                      value={taskType}
                      onChange={(event) => setTaskType(event.target.value)}
                      className="h-8 rounded-md border bg-background px-3 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {WRITING_TASKS.map((task) => (
                        <option key={task.value} value={task.value}>
                          {task.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex items-end gap-2 px-3 py-3">
                  <Button variant="ghost" size="icon" className="mb-1 shrink-0" onClick={() => fileInputRef.current?.click()}>
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Textarea
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder={mode === "qa" ? "Ask about the selected documents..." : mode === "write" ? "Describe the output you want..." : "Describe what should be reviewed..."}
                    className="max-h-48 min-h-[72px] resize-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        void submitPrompt();
                      }
                    }}
                  />
                  <Button size="icon" className="mb-1 shrink-0 rounded-xl" onClick={() => void submitPrompt()} disabled={!prompt.trim() || Boolean(busy)}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
            <div className="text-center text-xs text-muted-foreground">
              Local-only generation. Use Ctrl+Enter to send.
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
