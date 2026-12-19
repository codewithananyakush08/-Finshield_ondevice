import Tesseract from "tesseract.js";

export async function extractTextFromImageLocally(imageFile, onProgress) {
  const result = await Tesseract.recognize(imageFile, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof onProgress === "function") {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  return result.data.text || "";
}

// Generates a realistic synthetic WhatsApp scam screenshot in-memory for instant demo
export async function createSyntheticScamScreenshot() {
  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");

  // WhatsApp-style soft background
  ctx.fillStyle = "#ECE5DD";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header bar
  ctx.fillStyle = "#075E54";
  ctx.fillRect(0, 0, canvas.width, 64);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText("INSTANT LOAN HELPDESK (SIMULATION)", 28, 40);

  // Message bubble
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(36, 94, 688, 285, 16);
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.font = "bold 24px Arial, sans-serif";
  ctx.fillText("CONGRATULATIONS! RS 80,000 APPROVED", 64, 145);

  ctx.font = "21px Arial, sans-serif";
  ctx.fillStyle = "#1F2937";
  ctx.fillText("No CIBIL Check. 0% Interest for 30 Days.", 64, 192);
  ctx.fillText("Offer expires in 10 minutes!", 64, 230);
  ctx.fillText("Pay Rs 499 processing fee via UPI now.", 64, 268);

  ctx.fillStyle = "#B91C1C";
  ctx.font = "bold 20px Courier New, monospace";
  ctx.fillText("Download: http://fastcash-demo.xyz/loan.apk", 64, 322);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      const file = new File([blob], "synthetic_whatsapp_scam.png", {
        type: "image/png",
      });
      resolve({ file, previewUrl: URL.createObjectURL(blob) });
    }, "image/png");
  });
}