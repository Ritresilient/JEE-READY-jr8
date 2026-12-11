import { createServerFn } from "@tanstack/react-start";

const MODEL = "grok-4.5";

export const aiStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { configured: Boolean(process.env.XAI_API_KEY) };
});

type ChatContent =
  | string
  | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];

async function ask(system: string, user: ChatContent, maxTokens: number) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return { ok: false as const, error: "AI is not configured on the server yet." };
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    return { ok: false as const, error: `The model request failed (${res.status}). Nothing was saved.` };
  }
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content ?? "";
  try {
    return { ok: true as const, json: JSON.parse(text) as Record<string, unknown> };
  } catch {
    return { ok: false as const, error: "The model did not return a usable answer. Nothing was invented or saved." };
  }
}

function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function strList(value: unknown, max: number) {
  return Array.isArray(value) ? value.filter((x) => typeof x === "string").map((x) => x.slice(0, 500)).slice(0, max) : [];
}

const solveSystem = `You are a careful JEE (class 11–12) tutor for Mathematics, Physics, and Chemistry.
Return ONLY JSON with keys:
question (string), given (string[]), find (string), formulas (string[]),
concepts ({subject, chapter, topic, prerequisites: string[]}),
steps ({title, body}[]), finalAnswer (string), units (string), mistakes (string[]),
tip (string), difficulty (easy|foundation|main|advanced),
confidence (checked|uncertain|ambiguous|unreadable), note (string).
Use SI units unless the question states otherwise. Show the reasoning in steps.
If the source is unreadable or missing, set confidence to unreadable, leave finalAnswer empty, and explain in note.
Do not claim the question is from an official JEE paper. Do not invent missing data.`;

export const solveQuestion = createServerFn({ method: "POST" })
  .validator((input: { text?: string; imageDataUrl?: string }) => input)
  .handler(async ({ data }) => {
    const text = (data.text ?? "").trim().slice(0, 8000);
    const image = data.imageDataUrl ?? "";
    if (text.length < 8 && !image.startsWith("data:image/")) {
      return { ok: false as const, error: "Paste a question, or attach a photo of one." };
    }
    if (image && (!image.startsWith("data:image/") || image.length > 1_800_000)) {
      return { ok: false as const, error: "Image is over 1.2 MB or is not an image. Crop it before uploading." };
    }
    const user: ChatContent = image
      ? [
          { type: "text", text: text || "Read the question in the image and solve it." },
          { type: "image_url", image_url: { url: image } },
        ]
      : text;
    const result = await ask(solveSystem, user, 1400);
    if (!result.ok) return result;
    const j = result.json;
    const concepts = (j.concepts ?? {}) as Record<string, unknown>;
    const subject = ["Mathematics", "Physics", "Chemistry"].includes(String(concepts.subject))
      ? String(concepts.subject)
      : "Mathematics";
    const confidence = ["checked", "uncertain", "ambiguous", "unreadable"].includes(String(j.confidence))
      ? (String(j.confidence) as "checked" | "uncertain" | "ambiguous" | "unreadable")
      : "uncertain";
    return {
      ok: true as const,
      solved: {
        question: clip(j.question, 4000) || text,
        given: strList(j.given, 12),
        find: clip(j.find, 600),
        formulas: strList(j.formulas, 8),
        concepts: {
          subject,
          chapter: clip(concepts.chapter, 120),
          topic: clip(concepts.topic, 120),
          prerequisites: strList(concepts.prerequisites, 8),
        },
        steps: Array.isArray(j.steps)
          ? j.steps
              .slice(0, 12)
              .map((s) => {
                const row = (s ?? {}) as Record<string, unknown>;
                return { title: clip(row.title, 160) || "Step", body: clip(row.body, 1200) };
              })
              .filter((s) => s.body)
          : [],
        finalAnswer: confidence === "unreadable" ? "" : clip(j.finalAnswer, 400),
        units: clip(j.units, 120),
        mistakes: strList(j.mistakes, 8),
        tip: clip(j.tip, 500),
        difficulty: clip(j.difficulty, 20) || "main",
        confidence,
        note: clip(j.note, 600),
      },
    };
  });

export const followUp = createServerFn({ method: "POST" })
  .validator((input: { question: string; solution: string; mode: string }) => input)
  .handler(async ({ data }) => {
    const modes: Record<string, string> = {
      simpler: "Explain the same solution more simply, for a class 11 student.",
      hint: "Give one hint only. Do not reveal the final answer.",
      detailed: "Expand the solution with the missing algebra, still correct.",
      method: "Show a different valid method. Do not contradict the final answer if one was given.",
      formula: "Explain the formula that the solution depends on, including units and a common mistake.",
    };
    const instruction = modes[data.mode];
    if (!instruction) return { ok: false as const, error: "Unknown follow-up." };
    const result = await ask(
      "Return ONLY JSON {title, body}. Stay within class 11–12 PCM. Do not claim an official paper source.",
      `${instruction}\n\nQuestion:\n${data.question.slice(0, 4000)}\n\nSolution so far:\n${data.solution.slice(0, 6000)}`,
      800,
    );
    if (!result.ok) return result;
    return { ok: true as const, title: clip(result.json.title, 120) || "Follow-up", body: clip(result.json.body, 2500) };
  });

export const generateQuestions = createServerFn({ method: "POST" })
  .validator((input: { source: string; count?: number; difficulty?: string; subject?: string }) => input)
  .handler(async ({ data }) => {
    const count = Math.min(3, Math.max(1, Number(data.count) || 3));
    const result = await ask(
      `Write ${count} original practice questions similar in concept to the source. They must NOT be copies of an official paper and must not be labelled as official JEE questions.
Return ONLY JSON {questions:[{stem, subject, chapter, topic, difficulty, format, options, answer, solution}]}.
subject is Mathematics, Physics, or Chemistry.
format is single, multi, numerical, integer, assertion, or match.
For single, assertion, and match, answer is the 0-based option index as a string.
For multi, answer is comma-separated indices such as "0,2".
For numerical and integer, options is [] and answer is the value.
difficulty is easy, foundation, main, or advanced.`,
      `Subject hint: ${(data.subject ?? "any").slice(0, 40)}\nDifficulty hint: ${(data.difficulty ?? "main").slice(0, 20)}\nSource:\n${data.source.slice(0, 5000)}`,
      1400,
    );
    if (!result.ok) return result;
    const raw = Array.isArray(result.json.questions) ? result.json.questions : [];
    const questions = raw.slice(0, count).map((item, i) => {
      const q = (item ?? {}) as Record<string, unknown>;
      const subject = ["Mathematics", "Physics", "Chemistry"].includes(String(q.subject)) ? String(q.subject) : "Mathematics";
      const format = ["single", "multi", "numerical", "integer", "match", "assertion"].includes(String(q.format))
        ? String(q.format)
        : "single";
      return {
        id: `gen-${i}-${Date.now()}`,
        stem: clip(q.stem, 2000),
        subject,
        chapter: clip(q.chapter, 120) || "Generated practice",
        topic: clip(q.topic, 120) || "Unsorted",
        difficulty: ["easy", "foundation", "main", "advanced"].includes(String(q.difficulty)) ? String(q.difficulty) : "main",
        format,
        options: strList(q.options, 6),
        answer: clip(q.answer, 80),
        solution: clip(q.solution, 2000),
      };
    }).filter((q) => q.stem.length > 8 && q.answer);
    if (!questions.length) return { ok: false as const, error: "The model did not return usable practice questions." };
    return { ok: true as const, questions };
  });
