// SERVER ONLY. Turns a graded practice test into a downloadable file in one of three formats.
// Pure formatting - the API route (api/practice/[id]/export/route.ts) does the database read,
// the ownership check, and the actual HTTP response; this file only knows how to lay the same
// content out three different ways.
//
// PDF uses pdf-lib rather than the more common pdfkit: pdfkit reads its standard-font metrics
// from .afm files on disk at runtime, and that file read does not survive Next.js's webpack
// bundling on Vercel - it crashes the production build itself (an ERR_INVALID_ARG_TYPE from
// deep inside a bundled file path), not just a flaky runtime request. pdf-lib's standard fonts
// are plain data baked into the library's JS, so there is nothing to read from disk at all.
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";

export type ExportQuestion = {
  index: number;
  typeLabel: string;
  text: string;
  yourAnswer: string;
  marks: number;
  awardedMarks: number;
  /** Set for every type except theory (which has no single "correct" string). */
  correctAnswer: string | null;
  /** Theory only. */
  markingGuide: string | null;
  aiFeedback: string | null;
};

export type ExportData = {
  studentName: string;
  title: string;
  subject: string | null;
  dateLabel: string;
  score: number;
  maxScore: number;
  percent: number;
  questions: ExportQuestion[];
};

function answerLines(q: ExportQuestion): { label: string; value: string }[] {
  const lines = [{ label: "Your answer", value: q.yourAnswer || "Not answered" }];
  if (q.correctAnswer !== null) {
    lines.push({ label: "Correct answer", value: q.correctAnswer });
  } else {
    if (q.markingGuide) lines.push({ label: "Model answer", value: q.markingGuide });
    if (q.aiFeedback) lines.push({ label: "Feedback", value: q.aiFeedback });
  }
  return lines;
}

export function buildTxt(data: ExportData): string {
  const lines: string[] = [data.title];
  if (data.subject) lines.push(data.subject);
  lines.push(`${data.studentName} - ${data.dateLabel}`);
  lines.push(`Score: ${data.score} / ${data.maxScore} (${data.percent}%)`);
  lines.push("", "=".repeat(60), "");
  for (const q of data.questions) {
    lines.push(`Question ${q.index}. ${q.typeLabel} - ${q.awardedMarks}/${q.marks} marks`);
    lines.push(q.text);
    for (const l of answerLines(q)) lines.push(`${l.label}: ${l.value}`);
    lines.push("");
  }
  return lines.join("\n");
}

const PAGE_W = 595.28; // A4 in points
const PAGE_H = 841.89;
const MARGIN = 50;
const MAX_TEXT_WIDTH = PAGE_W - MARGIN * 2;

/** Breaks text into lines that each fit MAX_TEXT_WIDTH at this font/size - pdf-lib draws one
 * line per call and does no wrapping of its own, unlike pdfkit's .text(). */
function wrapLines(font: PDFFont, text: string, size: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > MAX_TEXT_WIDTH) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildPdfBuffer(data: ExportData): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const gray = rgb(0.33, 0.33, 0.33);
  const black = rgb(0, 0, 0);

  let page: PDFPage = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  function newPage() {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  }

  function paragraph(text: string, font: PDFFont, size: number, color = black, gapAfter = 5) {
    for (const line of wrapLines(font, text, size)) {
      if (y - size < MARGIN) newPage();
      page.drawText(line, { x: MARGIN, y, size, font, color });
      y -= size + gapAfter;
    }
  }

  paragraph(data.title, bold, 20, black, 8);
  if (data.subject) paragraph(data.subject, regular, 12, gray, 8);
  paragraph(`${data.studentName} - ${data.dateLabel}`, regular, 11, black, 10);
  paragraph(`Score: ${data.score} / ${data.maxScore} (${data.percent}%)`, bold, 15, black, 18);

  for (const q of data.questions) {
    if (y < MARGIN + 120) newPage();
    paragraph(`Question ${q.index}. ${q.typeLabel} - ${q.awardedMarks}/${q.marks} marks`, bold, 12, black, 6);
    paragraph(q.text, regular, 11, black, 8);
    for (const l of answerLines(q)) {
      paragraph(l.label, bold, 10.5, black, 2);
      paragraph(l.value, regular, 10.5, black, 8);
    }
    y -= 10;
  }

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}

export async function buildDocxBuffer(data: ExportData): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({ text: data.title, heading: HeadingLevel.TITLE }),
    ...(data.subject ? [new Paragraph({ text: data.subject, heading: HeadingLevel.HEADING_3 })] : []),
    new Paragraph({ children: [new TextRun({ text: `${data.studentName} - ${data.dateLabel}`, italics: true })] }),
    new Paragraph({ children: [new TextRun({ text: `Score: ${data.score} / ${data.maxScore} (${data.percent}%)`, bold: true, size: 28 })] }),
    new Paragraph({ text: "" }),
  ];

  for (const q of data.questions) {
    children.push(new Paragraph({ children: [new TextRun({ text: `Question ${q.index}. ${q.typeLabel} - ${q.awardedMarks}/${q.marks} marks`, bold: true })] }));
    children.push(new Paragraph({ text: q.text }));
    for (const l of answerLines(q)) {
      children.push(new Paragraph({ children: [new TextRun({ text: `${l.label}: `, bold: true }), new TextRun({ text: l.value })] }));
    }
    children.push(new Paragraph({ text: "" }));
  }

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
