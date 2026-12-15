import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { GeminiError, transcribeFile } from "@/lib/gemini";
import { currentStudent } from "@/lib/student-auth";
import { getKeyStatus, getStudentKeys } from "@/lib/student-ai-keys";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_VISION_BYTES = 15 * 1024 * 1024; // Gemini accepts about 20 MB per request
const MAX_CHARS = 400_000;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Same job as /api/extract, for a student's own practice material. Typed PDFs, .docx and .txt files
// never need an AI key at all; only a scanned PDF or a photo needs the student's own Gemini key.
export async function POST(req: Request) {
  const student = await currentStudent();
  if (!student) return fail("Please sign in again.", 401);

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("No file received.");
    if (file.size > MAX_BYTES) return fail("That file is over 100 MB.");

    const name = file.name.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    let method: "text" | "scan" = "text";
    const needsGemini = async () => {
      const status = await getKeyStatus(student.id);
      if (!status.gemini) throw new GeminiError("Reading a scanned PDF or photo needs your Gemini key specifically. Add one in Connect your AI, or upload a typed document instead.", 422);
      return getStudentKeys(student.id);
    };

    if (name.endsWith(".pdf")) {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      text = result.text ?? "";
      if (text.trim().length < 200) {
        // Probably a scanned PDF with no real text, so let Gemini read the pages.
        if (buffer.length > MAX_VISION_BYTES) {
          return fail("This PDF looks scanned and is too large to read (over 15 MB). Use a text PDF, or split it into smaller parts.", 422);
        }
        text = await transcribeFile(buffer, "application/pdf", await needsGemini());
        method = "scan";
      }
    } else if (name.endsWith(".docx")) {
      text = (await mammoth.extractRawText({ buffer })).value;
    } else if (name.endsWith(".txt")) {
      text = buffer.toString("utf-8");
    } else if (file.type.startsWith("image/")) {
      if (buffer.length > MAX_VISION_BYTES) return fail("That photo is over 15 MB. Use a smaller one.", 422);
      text = await transcribeFile(buffer, file.type, await needsGemini());
      method = "scan";
    } else if (name.endsWith(".doc")) {
      return fail("Old .doc files are not supported. Save it as .docx or PDF and upload again.", 422);
    } else {
      return fail("Use a PDF, .docx, .txt file or a photo.", 422);
    }

    text = text.replace(/\u0000/g, "").trim();
    if (text.length < 50) return fail("I could not find enough readable text in that file.", 422);

    const truncated = text.length > MAX_CHARS;
    if (truncated) text = text.slice(0, MAX_CHARS);
    return NextResponse.json({ text, chars: text.length, method, truncated });
  } catch (e) {
    if (e instanceof GeminiError) return fail(e.message, e.status >= 400 && e.status < 600 ? e.status : 500);
    console.error("practice extract failed", e);
    return fail("I could not read that file. It may be damaged or password protected.", 422);
  }
}
