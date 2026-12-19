import { getFlagText, getVerdictLabel } from "../data/translations";

export function buildWhatsAppShareText(result, language) {
  const verdict = getVerdictLabel(result.verdict, language);
  const reasons =
    result.flags.length > 0
      ? result.flags.map((f) => `- ${getFlagText(f, language)}`).join("\n")
      : "- Verified safely on FinShield Local.";

  return `⚠️ *FINSHIELD SAFETY ALERT (${verdict.badge})*\n\n${verdict.title}\nRisk Score: ${result.riskScore}/100\n\n*Why flagged:*\n${reasons}\n\n✅ *Stay Safe:* Do NOT click links, do NOT install .apk files, and never pay upfront UPI fees. Verify lenders on sachet.rbi.org.in or call 1930.`;
}

export function build1930ComplaintSummary(result) {
  const timestamp = new Date().toLocaleString("en-IN");
  const urlsText =
    result.urls && result.urls.length > 0
      ? result.urls.map((u) => `  - ${u.rawUrl} (Risk: ${u.urlRisk}/100)`).join("\n")
      : "  - None detected";

  const flagsText =
    result.flags && result.flags.length > 0
      ? result.flags.map((f) => `  - ${getFlagText(f, "en")}`).join("\n")
      : "  - Suspicious loan solicitation pattern";

  const fileLine = result.fileInfo
    ? `Suspicious File: ${result.fileInfo.name} (${result.fileInfo.magicType})\n`
    : "";

  const category = result.flags.includes("apk_trap") || result.flags.includes("dangerous_file_ext")
    ? "Fake Loan App / Malicious APK Fraud"
    : "Fake Digital Loan / Upfront Fee / Phishing Scam";

  return `=== GOLDEN-HOUR CYBER FRAUD REPORT SUMMARY (1930 / cybercrime.gov.in) ===
Generated On       : ${timestamp}
Incident Category  : ${category}
Local Risk Verdict : ${result.verdict} (${result.riskScore}/100)
${fileLine}Suspicious Links   :
${urlsText}

Detected Warning Indicators:
${flagsText}

--- Fill Before Submitting on cybercrime.gov.in / Telling 1930 ---
1. Sender Phone / WhatsApp ID : [Enter Scammer Number / Sender ID]
2. Amount Lost (INR)          : [Enter Amount if Paid, else Rs 0]
3. UPI Ref / UTR Number       : [Enter 12-Digit UTR if Paid]
4. Date & Time of Debit       : [Enter Exact Transaction Time]

(Privacy Note: Generated 100% locally. Never include your ATM PIN, UPI PIN, or OTPs.)`;
}

export function downloadSafetyAlertPNG(result, language) {
  const verdict = getVerdictLabel(result.verdict, language);
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle =
    result.verdict === "HIGH_RISK"
      ? "#DC2626"
      : result.verdict === "CAUTION"
      ? "#D97706"
      : "#059669";
  ctx.fillRect(0, 0, canvas.width, 16);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.fillText("FINSHIELD LOCAL  •  FAMILY SAFETY ALERT (FIN07)", 44, 62);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText(`${verdict.badge}: Risk Score ${result.riskScore}/100`, 44, 118);

  ctx.fillStyle = "#1E293B";
  ctx.fillRect(44, 148, 712, 200);

  ctx.fillStyle = "#E2E8F0";
  ctx.font = "20px Arial, sans-serif";
  const summaryLine =
    result.flags.length > 0
      ? getFlagText(result.flags[0], language).slice(0, 140)
      : verdict.title;

  const words = summaryLine.split(" ");
  let line = "";
  let y = 195;
  for (const w of words) {
    const testLine = line + w + " ";
    if (ctx.measureText(testLine).width > 650) {
      ctx.fillText(line, 68, y);
      line = w + " ";
      y += 34;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, 68, y);

  ctx.fillStyle = "#34D399";
  ctx.font = "bold 19px Arial, sans-serif";
  ctx.fillText(
    "DO NOT CLICK LINKS  |  NO UPFRONT UPI FEE  |  VERIFY: sachet.rbi.org.in  |  HELPLINE: 1930",
    44,
    404
  );

  const link = document.createElement("a");
  link.download = `FinShield-Alert-${result.riskScore}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}