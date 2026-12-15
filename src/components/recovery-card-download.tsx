"use client";
import { useRef } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const W = 1000;
const H = 560;

function draw(canvas: HTMLCanvasElement, fullName: string, serialFormatted: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = W;
  canvas.height = H;

  // Card background + border.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 34px Arial, sans-serif";
  ctx.fillText("StudyAI - account recovery card", 50, 80);

  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(50, 105);
  ctx.lineTo(W - 50, 105);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = "22px Arial, sans-serif";
  ctx.fillText("Name", 50, 165);
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText(fullName, 50, 200);

  ctx.fillStyle = "#64748b";
  ctx.font = "22px Arial, sans-serif";
  ctx.fillText("Serial number - this is how you log in and the only way to reset a forgotten password", 50, 270);

  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(50, 295, W - 100, 110);
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 64px 'Courier New', monospace";
  ctx.fillText(serialFormatted, 70, 365);

  ctx.fillStyle = "#64748b";
  ctx.font = "20px Arial, sans-serif";
  const warn = "Keep this somewhere safe and private, like you would a password. Anyone who has both your name and this serial can reset your password.";
  wrapText(ctx, warn, 50, 455, W - 100, 28);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "16px Arial, sans-serif";
  ctx.fillText(`Generated ${new Date().toLocaleDateString()}`, 50, H - 35);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

export function RecoveryCardDownload({ fullName, serialFormatted }: { fullName: string; serialFormatted: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    draw(canvas, fullName, serialFormatted);
    const link = document.createElement("a");
    link.download = "studyai-recovery-card.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <>
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      <Button variant="outline" onClick={handleDownload}>
        <Download /> Download recovery card
      </Button>
    </>
  );
}
