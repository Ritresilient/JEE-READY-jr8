import { useEffect, useState } from "react";
import { SUBJECTS, type LibraryKind, type Subject } from "@/lib/jee/types";
import { MAX_FILE_BYTES, deleteBlob, getBlob, putBlob } from "@/lib/jee/files";
import { useJee } from "@/lib/jee/store";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

const KINDS: { id: LibraryKind; label: string }[] = [
  { id: "notes", label: "Notes" },
  { id: "pdf", label: "PDF" },
  { id: "paper", label: "Question paper" },
  { id: "image", label: "Image" },
  { id: "screenshot", label: "Screenshot" },
  { id: "formula-sheet", label: "Formula sheet" },
  { id: "solution", label: "Saved solution" },
  { id: "practice", label: "Practice set" },
];

export function Library() {
  const store = useJee();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<LibraryKind | "all">("all");
  const [subject, setSubject] = useState<Subject | "all">("all");
  const [fav, setFav] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [source, setSource] = useState("My notes");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [uploadKind, setUploadKind] = useState<LibraryKind>("notes");
  const [uploadSubject, setUploadSubject] = useState<Subject>("Mathematics");
  const [topicId, setTopicId] = useState("");

  const rows = store.library.filter((item) => {
    if (kind !== "all" && item.kind !== kind) return false;
    if (subject !== "all" && item.subject !== subject) return false;
    if (fav && !item.favorite) return false;
    if (q && !`${item.name} ${item.text ?? ""} ${item.tags.join(" ")} ${item.chapter ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("This browser copy keeps files under 1.2 MB. Export a backup before storing large papers.");
      return;
    }
    const id = `file-${crypto.randomUUID()}`;
    await putBlob(id, file);
    store.addLibrary({
      name: name.trim() || file.name,
      kind: uploadKind,
      subject: uploadSubject,
      chapter,
      topic,
      tags: [],
      favorite: false,
      source,
      fileId: id,
      mime: file.type,
      topicId: topicId || undefined,
    });
    setName("");
    setError("");
  }

  return (
    <Page
      kicker="Study library"
      title="Your own shelf"
      lede="Notes, papers, images and formula sheets stay in this browser. Link an item to a tracker topic so it sits with the chapter."
    >
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <FieldLabel>Title</FieldLabel>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Kind</FieldLabel>
            <select className="field" value={uploadKind} onChange={(e) => setUploadKind(e.target.value as LibraryKind)}>
              {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Subject</FieldLabel>
            <select className="field" value={uploadSubject} onChange={(e) => setUploadSubject(e.target.value as Subject)}>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Chapter</FieldLabel>
            <input className="field" value={chapter} onChange={(e) => setChapter(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Topic label</FieldLabel>
            <input className="field" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Link to tracker</FieldLabel>
            <select className="field" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">None</option>
              {store.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Note text</FieldLabel>
            <textarea className="field min-h-20" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Source label</FieldLabel>
            <input className="field" value={source} onChange={(e) => setSource(e.target.value)} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => {
            if (!name.trim() && !text.trim()) return;
            store.addLibrary({
              name: name.trim() || "Untitled note",
              kind: uploadKind,
              subject: uploadSubject,
              chapter,
              topic,
              tags: [],
              favorite: false,
              source,
              text,
              topicId: topicId || undefined,
            });
            setName("");
            setText("");
          }}>Save note</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-surface-2 px-3 text-sm">
            Attach file
            <input className="sr-only" type="file" accept="image/*,application/pdf" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        </div>
        {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      </Card>
      <div className="grid gap-2 sm:grid-cols-4">
        <input className="field" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field" value={kind} onChange={(e) => setKind(e.target.value as LibraryKind | "all")}>
          <option value="all">All kinds</option>
          {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
        <select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject | "all")}>
          <option value="all">All subjects</option>
          {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="field text-left" onClick={() => setFav((v) => !v)}>{fav ? "Favorites only" : "All items"}</button>
      </div>
      {!rows.length ? <Empty title="The shelf is empty" body="Save a note or attach a small PDF or image. Large files should stay in your own drive and be linked by a source label." /> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((item) => (
          <Card key={item.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{item.name}</h2>
                <p className="text-xs text-muted">{item.subject} · {item.chapter} · {item.createdAt.slice(0, 10)} · {item.source}</p>
              </div>
              <Pill>{KINDS.find((k) => k.id === item.kind)?.label}</Pill>
            </div>
            {item.text ? <p className="mt-2 line-clamp-4 text-sm text-muted">{item.text}</p> : null}
            {item.fileId ? <FilePreview id={item.fileId} mime={item.mime} name={item.name} /> : null}
            {item.tags.length ? <p className="mt-2 text-xs text-faint">{item.tags.join(" · ")}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => store.updateLibrary(item.id, { favorite: !item.favorite })}>{item.favorite ? "Favorited" : "Favorite"}</Button>
              <Button variant="ghost" onClick={() => { if (item.text) { store.setDraftSolve(item.text); store.setSection("solve"); } }}>Solve text</Button>
              <Button variant="danger" onClick={async () => {
                if (!confirm(`Delete ${item.name}?`)) return;
                if (item.fileId) await deleteBlob(item.fileId);
                store.deleteLibrary(item.id);
              }}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}

function FilePreview({ id, mime, name }: { id: string; mime?: string; name: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let dead = false;
    let object = "";
    void getBlob(id).then((blob) => {
      if (!blob || dead) return;
      object = URL.createObjectURL(blob);
      setUrl(object);
    });
    return () => {
      dead = true;
      if (object) URL.revokeObjectURL(object);
    };
  }, [id]);
  if (!url) return <p className="mt-2 text-xs text-faint">File attached</p>;
  if (mime?.startsWith("image/")) return <img src={url} alt={name} className="mt-3 max-h-48 rounded-xl" />;
  return <a className="mt-3 inline-flex min-h-11 items-center text-sm text-primary" href={url} download={name}>Download file</a>;
}
