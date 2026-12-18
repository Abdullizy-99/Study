// SERVER ONLY. Turns a graded practice test into a downloadable file in one of three formats.
// Pure formatting - the API route (api/practice/[id]/export/route.ts) does the database read,
// the ownership check, and the actual HTTP response; this file only knows how to lay the same
// content out three different ways.
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import PDFDocument from "pdfkit";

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

export function buildPdfBuffer(data: ExportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Helvetica-Bold").fontSize(20).text(data.title);
    if (data.subject) doc.font("Helvetica").fontSize(12).fillColor("#555555").text(data.subject);
    doc.moveDown(0.5);
    doc.fillColor("#000000").font("Helvetica").fontSize(11).text(`${data.studentName} - ${data.dateLabel}`);
    doc.font("Helvetica-Bold").fontSize(15).text(`Score: ${data.score} / ${data.maxScore} (${data.percent}%)`);
    doc.moveDown();
    doc.moveTo(doc.x, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).strokeColor("#dddddd").stroke();
    doc.moveDown();

    for (const q of data.questions) {
      if (doc.y > doc.page.height - 150) doc.addPage();
      doc.font("Helvetica-Bold").fontSize(12).text(`Question ${q.index}. ${q.typeLabel} - ${q.awardedMarks}/${q.marks} marks`);
      doc.font("Helvetica").fontSize(11).text(q.text);
      doc.moveDown(0.3);
      for (const l of answerLines(q)) {
        doc.font("Helvetica-Bold").fontSize(10.5).text(`${l.label}: `, { continued: true }).font("Helvetica").text(l.value);
      }
      doc.moveDown();
    }

    doc.end();
  });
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
