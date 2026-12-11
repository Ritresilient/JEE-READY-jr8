import { createServerFn } from "@tanstack/react-start";
import type { Difficulty, GeneratedQuestion, QFormat, SolveResult, Subject } from "./types";

const SUBJECTS: Subject[] = ["Mathematics", "Physics", "Chemistry"];
const FORMATS: QFormat[] = ["single", "multi", "numerical", "integer", "match", "assertion"];
const DIFFS: Difficulty[] = ["easy", "foundation", "main", "advanced"];

export const aiStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { configured: Boolean(process.env.XAI_API_KEY) };
});

type Msg = { role: "system" | "user"; content: string | { type: string; text?: string; image_url?: { url: string } }[] };

async function complete(messages: Msg[], maxTokens: number) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return {
      ok: false as const,
      error: "AI is not configured on the server. Practice bank, tracker, tests and notes still work.",
    };
  }
  const send = async (json: boolean) => {
    const body: Record<string, unknown> = {
      model: "grok-4.5",
      messages,
      max_tokens: maxTokens,
      temperature: 0.2,
    };
    if (json) body.response_format = { type: "json_object" };
    return fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
  };
  try {
    let res = await send(true);
    if (res.status === 400) res = await send(false);
    if (res.status === 429) {
      return { ok: false as const, error: "The AI service is rate-limited. Wait a moment and try once more." };
    }
    if (!res.ok) return { ok: false as const, error: `AI request failed (${res.status}). No solution was invented.` };
    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = payload.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) return { ok: false as const, error: "The model returned an empty response." };
    return { ok: true as const, text };
  } catch {
    return { ok: false as const, error: "Could not reach the AI service." };
  }
}

function parseJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("parse");
  }
}

function asSubject(value: unknown): Subject {
  const text = String(value ?? "");
  const hit = SUBJECTS.find((s) => s.toLowerCase() === text.toLowerCase());
  if (hit) return hit;
  if (/phys/i.test(text)) return "Physics";
  if (/chem/i.test(text)) return "Chemistry";
  return "Mathematics";
}

function asDifficulty(value: unknown): Difficulty {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("adv")) return "advanced";
  if (text.includes("main")) return "main";
  if (text.includes("found")) return "foundation";
  if (text.includes("easy")) return "easy";
  const hit = DIFFS.find((d) => d === text);
  return hit ?? "main";
}

function asFormat(value: unknown): QFormat {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("multi")) return "multi";
  if (text.includes("integer")) return "integer";
  if (text.includes("num")) return "numerical";
  if (text.includes("match")) return "match";
  if (text.includes("assert")) return "assertion";
  const hit = FORMATS.find((f) => f === text);
  return hit ?? "single";
}

function cleanSolve(value: unknown): SolveResult | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const concepts = (row.concepts ?? {}) as Record<string, unknown>;
  const formulas = Array.isArray(row.formulas) ? row.formulas : [];
  const steps = Array.isArray(row.steps) ? row.steps : [];
  return {
    question: String(row.question ?? ""),
    given: Array.isArray(row.given) ? row.given.map(String) : [],
    find: String(row.find ?? ""),
    formulas: formulas.map((item) => {
      const f = item as Record<string, unknown>;
      return {
        expression: String(f.expression ?? ""),
        variables: String(f.variables ?? ""),
        units: String(f.units ?? ""),
        when: String(f.when ?? ""),
      };
    }),
    concepts: {
      subject: String(concepts.subject ?? ""),
      chapter: String(concepts.chapter ?? ""),
      topic: String(concepts.topic ?? ""),
      prerequisites: Array.isArray(concepts.prerequisites) ? concepts.prerequisites.map(String) : [],
    },
    steps: steps.map((item, index) => {
      const s = item as Record<string, unknown>;
      return { title: String(s.title ?? `Step ${index + 1}`), body: String(s.body ?? "") };
    }),
    finalAnswer: String(row.finalAnswer ?? ""),
    commonMistakes: Array.isArray(row.commonMistakes) ? row.commonMistakes.map(String) : [],
    jeeTip: String(row.jeeTip ?? ""),
    difficulty: String(row.difficulty ?? "JEE Main"),
    confidence: row.confidence === "checked" ? "checked" : "uncertain",
    uncertaintyNote: String(row.uncertaintyNote ?? ""),
    ambiguous: Boolean(row.ambiguous),
    unreadable: Boolean(row.unreadable),
  };
}

const SOLVE_SYSTEM = `You are a careful JEE tutor. Return only JSON with this shape:
{"question":"","given":[""],"find":"","formulas":[{"expression":"","variables":"","units":"","when":""}],"concepts":{"subject":"Mathematics|Physics|Chemistry","chapter":"","topic":"","prerequisites":[""]},"steps":[{"title":"","body":""}],"finalAnswer":"","commonMistakes":[""],"jeeTip":"","difficulty":"Easy|Foundation|JEE Main|JEE Advanced","confidence":"checked|uncertain","uncertaintyNote":"","ambiguous":false,"unreadable":false}
Rules:
- Do not invent missing data. If the question is ambiguous or an image is unreadable, set ambiguous or unreadable true, explain in uncertaintyNote, and do not fake a final answer.
- Check arithmetic, units and signs. Set confidence to "checked" only if you rechecked the calculation. Otherwise use "uncertain".
- Use LaTeX inside $...$ for mathematics. Keep chemistry equations readable.
- Physics: state the sign convention. Chemistry: mention conditions when a reaction needs them.
- Never claim the solution is an official JEE answer key.`;

export const solveQuestion = createServerFn({ method: "POST" })
  .validator((input: { text?: string; imageDataUrl?: string }) => input)
  .handler(async ({ data }) => {
    const text = (data.text ?? "").trim().slice(0, 8000);
    const image = data.imageDataUrl ?? "";
    if (!text && !image) return { ok: false as const, error: "Add a question first." };
    if (image && !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(image)) {
      return { ok: false as const, error: "Use a PNG, JPG, WEBP or GIF image." };
    }
    if (image.length > 1_800_000) return { ok: false as const, error: "That image is too large. Crop it and try again." };
    const userContent = image
      ? [
          { type: "text", text: text || "Read the question in the image and solve it. If it is unreadable, say so." },
          { type: "image_url", image_url: { url: image } },
        ]
      : text;
    const result = await complete(
      [
        { role: "system", content: SOLVE_SYSTEM },
        { role: "user", content: userContent },
      ],
      1800,
    );
    if (!result.ok) return result;
    try {
      const solved = cleanSolve(parseJson(result.text));
      if (!solved) return { ok: false as const, error: "The model response could not be read.", raw: result.text.slice(0, 4000) };
      return { ok: true as const, solved, raw: "" };
    } catch {
      return {
        ok: false as const,
        error: "The model did not return the required structure. The unverified text is below.",
        raw: result.text.slice(0, 4000),
      };
    }
  });

export const solveFollowup = createServerFn({ method: "POST" })
  .validator((input: { question: string; solution: string; mode: string }) => input)
  .handler(async ({ data }) => {
    const mode = data.mode;
    const instructions: Record<string, string> = {
      simpler: "Explain the same solution more simply. Do not skip the reason for each move.",
      hint: "Give one hint only. Do not reveal the full solution.",
      detailed: "Expand the solution with the algebraic transformations written out.",
      method: "Show a different valid method. Say if no honest alternative exists.",
      formula: "Explain each formula used: variables, units and when it applies.",
    };
    const ask = instructions[mode];
    if (!ask) return { ok: false as const, error: "Unknown follow-up." };
    const result = await complete(
      [
        {
          role: "system",
          content:
            'Return only JSON {"title":"","body":""}. Be accurate. If unsure, say so in the body. Use $...$ for mathematics.',
        },
        {
          role: "user",
          content: `${ask}\n\nQuestion:\n${data.question.slice(0, 4000)}\n\nPrevious solution:\n${data.solution.slice(0, 4000)}`,
        },
      ],
      900,
    );
    if (!result.ok) return result;
    try {
      const parsed = parseJson(result.text) as { title?: string; body?: string };
      return { ok: true as const, title: String(parsed.title ?? "Follow-up"), body: String(parsed.body ?? "") };
    } catch {
      return { ok: true as const, title: "Unverified model text", body: result.text.slice(0, 3000) };
    }
  });

export const extractImage = createServerFn({ method: "POST" })
  .validator((input: { imageDataUrl: string }) => input)
  .handler(async ({ data }) => {
    const image = data.imageDataUrl ?? "";
    if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(image)) {
      return { ok: false as const, error: "Use a PNG, JPG, WEBP or GIF image." };
    }
    if (image.length > 1_800_000) return { ok: false as const, error: "That image is too large." };
    const result = await complete(
      [
        {
          role: "system",
          content:
            'Transcribe the academic question. Return only JSON {"text":"","unreadable":false,"note":"","subject":"","topic":""}. Do not solve it. If parts are unreadable, set unreadable true and do not guess the missing symbols.',
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe the question in this image." },
            { type: "image_url", image_url: { url: image } },
          ],
        },
      ],
      800,
    );
    if (!result.ok) return result;
    try {
      const parsed = parseJson(result.text) as Record<string, unknown>;
      return {
        ok: true as const,
        text: String(parsed.text ?? ""),
        unreadable: Boolean(parsed.unreadable),
        note: String(parsed.note ?? ""),
        subject: String(parsed.subject ?? ""),
        topic: String(parsed.topic ?? ""),
      };
    } catch {
      return { ok: false as const, error: "Could not read a transcription.", raw: result.text.slice(0, 2000) };
    }
  });

function cleanGenerated(value: unknown): GeneratedQuestion[] {
  const row = value as { questions?: unknown };
  const list = Array.isArray(row?.questions) ? row.questions : [];
  return list.slice(0, 5).map((item) => {
    const q = item as Record<string, unknown>;
    return {
      stem: String(q.stem ?? "").trim(),
      format: asFormat(q.format),
      options: Array.isArray(q.options) ? q.options.map(String).slice(0, 6) : [],
      answer: String(q.answer ?? "").trim(),
      solution: String(q.solution ?? "").trim(),
      difficulty: asDifficulty(q.difficulty),
      subject: asSubject(q.subject),
      chapter: String(q.chapter ?? "General"),
      topic: String(q.topic ?? "General"),
      concepts: Array.isArray(q.concepts) ? q.concepts.map(String).slice(0, 6) : [],
    };
  }).filter((q) => q.stem && q.answer && q.solution);
}

export const generateQuestions = createServerFn({ method: "POST" })
  .validator(
    (input: {
      mode: "similar" | "concept";
      source: string;
      count: number;
      difficulty: Difficulty | "any";
      subject?: string;
      chapter?: string;
      topic?: string;
      format?: QFormat | "any";
    }) => input,
  )
  .handler(async ({ data }) => {
    const source = data.source.trim().slice(0, 8000);
    if (source.length < 8) return { ok: false as const, error: "Add source material first." };
    const count = Math.min(5, Math.max(1, Math.round(data.count || 1)));
    const mode =
      data.mode === "similar"
        ? "Write new questions that test the same idea with different numbers or conditions. Do not only swap one number."
        : "Write new questions on the concepts in the source. Include application and, if the count allows, a multi-concept item.";
    const result = await complete(
      [
        {
          role: "system",
          content: `You write original JEE-style practice. These are NOT official JEE questions. Return only JSON:
{"questions":[{"stem":"","format":"single|multi|numerical|integer|match|assertion","options":[""],"answer":"","solution":"","difficulty":"easy|foundation|main|advanced","subject":"Mathematics|Physics|Chemistry","chapter":"","topic":"","concepts":[""]}]}
Answer rules: single, match and assertion store the correct option index as a string ("0"). multi stores correct indices joined by commas ("0,2"). numerical and integer store the value.
${mode}
Produce exactly ${count} questions. Avoid duplicating the source wording.`,
        },
        {
          role: "user",
          content: `Difficulty: ${data.difficulty}. Subject: ${data.subject || "infer"}. Chapter: ${data.chapter || "infer"}. Topic: ${data.topic || "infer"}. Format: ${data.format || "any"}.\n\nSource:\n${source}`,
        },
      ],
      2200,
    );
    if (!result.ok) return result;
    try {
      const questions = cleanGenerated(parseJson(result.text));
      if (!questions.length) {
        return { ok: false as const, error: "No usable questions came back.", raw: result.text.slice(0, 3000) };
      }
      return { ok: true as const, questions };
    } catch {
      return { ok: false as const, error: "The generator response could not be read.", raw: result.text.slice(0, 3000) };
    }
  });
