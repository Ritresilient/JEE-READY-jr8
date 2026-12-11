export async function extractPdfText(data: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist");
  const worker = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.toString();
  const doc = await pdfjs.getDocument({ data }).promise;
  const max = Math.min(doc.numPages, 8);
  const parts: string[] = [];
  for (let i = 1; i <= max; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => (typeof item === "object" && item && "str" in item ? String(item.str) : ""))
      .join(" ");
    parts.push(text);
  }
  if (doc.numPages > max) parts.push(`Only the first ${max} pages were read.`);
  return parts.join("\n").replace(/[ \t]{2,}/g, " ").trim();
}
