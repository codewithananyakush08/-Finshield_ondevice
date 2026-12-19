import modelWeights from "../data/model_weights.json";

const OFFICIAL_BANK_DOMAINS = [
  "sbi.co.in",
  "onlinesbi.sbi",
  "hdfcbank.com",
  "icicibank.com",
  "axisbank.com",
  "rbi.org.in",
  "sachet.rbi.org.in",
  "bajajfinserv.in",
  "kotak.com",
  "pnbindia.in",
  "bankofbaroda.in",
  "canarabank.com",
  "indusind.com",
  "cybercrime.gov.in",
];

const BRAND_KEYWORDS = [
  "sbi",
  "hdfc",
  "icici",
  "axis",
  "rbi",
  "mudra",
  "bajaj",
  "kotak",
  "pnb",
  "canara",
];

const URL_SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "is.gd", "cutt.ly", "goo.gl"];
const RISKY_TLDS = [".xyz", ".top", ".click", ".tk", ".buzz", ".info", ".ml", ".ga", ".cf"];

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function calculateEntropy(str) {
  const freq = {};
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
  return Object.values(freq).reduce((acc, count) => {
    const p = count / str.length;
    return acc - p * Math.log2(p);
  }, 0);
}

function runLocalMLModel(text) {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
  const ngrams = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    ngrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }

  const tf = {};
  for (const gram of ngrams) {
    if (modelWeights.features[gram]) {
      tf[gram] = (tf[gram] || 0) + 1;
    }
  }

  const tfidf = {};
  let normSq = 0;
  for (const [gram, count] of Object.entries(tf)) {
    const val = count * modelWeights.features[gram].idf;
    tfidf[gram] = val;
    normSq += val * val;
  }

  const norm = Math.sqrt(normSq);
  let logit = modelWeights.intercept;
  const contributions = [];

  if (norm > 0) {
    for (const [gram, val] of Object.entries(tfidf)) {
      const normalizedVal = val / norm;
      const contrib = normalizedVal * modelWeights.features[gram].weight;
      logit += contrib;
      contributions.push({ term: gram, contribution: contrib });
    }
  }

  const probability = 1 / (1 + Math.exp(-logit));
  const topDrivers = contributions
    .filter((c) => c.contribution > 0.05)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 4);

  return {
    mlProbability: Math.round(probability * 100),
    topDrivers,
  };
}

function inspectUrlsStatically(text) {
  const urlRegex = /((?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[^\s]*)?|(?:https?:\/\/)?\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:\/[^\s]*)?)/gi;
  const matches = text.match(urlRegex) || [];
  const inspected = [];
  const urlFlags = new Set();

  for (const rawUrl of matches) {
    const normalized = rawUrl.startsWith("http") ? rawUrl : `http://${rawUrl}`;
    let hostname = "";
    let pathname = "";

    try {
      const parsed = new URL(normalized);
      hostname = parsed.hostname.toLowerCase();
      pathname = parsed.pathname.toLowerCase();
    } catch {
      hostname = rawUrl.split("/")[0].toLowerCase();
    }

    const isOfficial = OFFICIAL_BANK_DOMAINS.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`)
    );

    const issues = [];
    let urlRisk = 0;

    if (pathname.endsWith(".apk") || rawUrl.toLowerCase().includes(".apk")) {
      issues.push("Direct .apk App Installer");
      urlFlags.add("apk_trap");
      urlRisk += 50;
    }

    if (URL_SHORTENERS.some((s) => hostname === s || hostname.endsWith(`.${s}`))) {
      issues.push("Hidden Destination (URL Shortener)");
      urlFlags.add("shortened_url");
      urlRisk += 25;
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
      issues.push("Raw IP Address Hosting");
      urlFlags.add("suspicious_url");
      urlRisk += 35;
    }

    if (RISKY_TLDS.some((tld) => hostname.endsWith(tld))) {
      issues.push("High-Risk Domain Extension");
      urlFlags.add("suspicious_url");
      urlRisk += 25;
    }

    if (!rawUrl.toLowerCase().startsWith("https://") && !isOfficial) {
      issues.push("Unencrypted / No HTTPS");
      urlRisk += 10;
    }

    if (!isOfficial) {
      const hostCore = hostname.replace(/^www\./, "").split(".")[0];
      const normalizedLookalike = hostCore.replace(/1/g, "l").replace(/0/g, "o");
      const spoofedBrand = BRAND_KEYWORDS.find(
        (b) =>
          hostCore.includes(b) ||
          normalizedLookalike.includes(b) ||
          levenshtein(hostCore.slice(0, b.length + 1), b) <= 1
      );
      if (spoofedBrand) {
        issues.push(`Spoofs "${spoofedBrand.toUpperCase()}" on Unofficial Domain`);
        urlFlags.add("typosquatting");
        urlRisk += 40;
      }
    }

    const entropy = calculateEntropy(hostname);
    if (entropy > 3.9 && !isOfficial) {
      issues.push(`High Domain Entropy (${entropy.toFixed(2)})`);
      urlRisk += 15;
    }

    inspected.push({
      rawUrl,
      hostname,
      protocol: rawUrl.toLowerCase().startsWith("https://") ? "HTTPS" : "HTTP/No Scheme",
      entropy: Number(entropy.toFixed(2)),
      isOfficial,
      issues,
      urlRisk: Math.min(100, urlRisk),
    });
  }

  return { inspected, urlFlags: Array.from(urlFlags) };
}

const PATTERN_RULES = [
  {
    id: "apk_trap",
    weight: 45,
    regex: /\b(install\s*apk|download\s*apk|\.apk|apk\s*file)\b/gi,
  },
  {
    id: "upfront_fee",
    weight: 40,
    regex: /\b(processing\s*fee|processing\s*charge|registration\s*fee|gst\s*charge|security\s*deposit|verification\s*charge|charge\s*pehle|fee\s*bhejein|upi\s*karein|jama\s*karein)\b/gi,
  },
  {
    id: "no_cibil",
    weight: 30,
    regex: /\b(no\s*cibil|without\s*cibil|bina\s*cibil|bina\s*kagaz|zero\s*interest|0%\s*interest|no\s*documents|100%\s*approval|guaranteed\s*loan|bina\s*janch|bina\s*guarantor)\b/gi,
  },
  {
    id: "urgency",
    weight: 20,
    regex: /\b(expires\s*in|last\s*chance|final\s*warning|act\s*now|account\s*block|offer\s*ends|turant|abhi\s*click|aaj\s*hi|penalty)\b/gi,
  },
  {
    id: "credential_theft",
    weight: 35,
    regex: /\b(share\s*otp|send\s*otp|whatsapp\s*your\s*otp|share\s*debit\s*card|aadhaar\s*bhejein|pan\s*card\s*bhejein|verify\s*aadhaar)\b/gi,
  },
];

const SAFETY_ADVISORY_REGEX = /\b(never\s*share\s*your\s*otp|never\s*ask\s*for\s*upfront|do\s*not\s*install\s*apk|official\s*yono|official\s*bajaj|emi\s*payment.*successfully\s*received|safaltapoorvak\s*jama)\b/i;

const FINANCIAL_CONTEXT_REGEX = /\b(loan|emi|bank|upi|rs|inr|₹|credit|cibil|kyc|aadhaar|pan|otp|pin|cvv|rbi|nbfc|mudra|interest|byaj|karz|khata|account|disburs|sanction|processing|approve|approved|cash|money|paise|rupee|lakh|crore|fund|subsidy|salary|install|download|click|link|verify|offer|apply|apk)\b/i;

export function validateScanInput(rawText, mode = "sms") {
  const text = rawText.trim();
  if (!text) {
    return { valid: false, error: "Please enter a message or link to inspect." };
  }

  if (mode === "url") {
    const urlCheck = /((?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[^\s]*)?|(?:https?:\/\/)?\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:\/[^\s]*)?)/i;
    if (!urlCheck.test(text)) {
      return {
        valid: false,
        error: "Invalid link format. Enter a valid URL or domain (e.g., https://example.com or bit.ly/demo).",
      };
    }
    return { valid: true, error: "" };
  }

  if (text.length < 10) {
    return {
      valid: false,
      error: "Message is too short. Please paste at least 10 characters (a full SMS or sentence).",
    };
  }

  if (!/[a-zA-Z\u0900-\u0D7F]/.test(text)) {
    return {
      valid: false,
      error: "Please enter readable text or a valid link, not only numbers or symbols.",
    };
  }

  return { valid: true, error: "" };
}

export function analyzeMessageLocally(rawText) {
  const startTime = performance.now();
  const text = rawText.trim();
  if (!text) return null;

  const mlResult = runLocalMLModel(text);
  const { inspected: urls, urlFlags } = inspectUrlsStatically(text);

  const triggeredRules = new Set(urlFlags);
  const highlightRanges = [];
  let ruleScore = 0;

  for (const rule of PATTERN_RULES) {
    const matches = [...text.matchAll(rule.regex)];
    if (matches.length > 0) {
      triggeredRules.add(rule.id);
      ruleScore += rule.weight;
      for (const m of matches) {
        highlightRanges.push({
          start: m.index,
          end: m.index + m[0].length,
          reasonId: rule.id,
        });
      }
    }
  }

  for (const u of urls) {
    if (!u.isOfficial && u.issues.length > 0) {
      const idx = text.indexOf(u.rawUrl);
      if (idx !== -1) {
        highlightRanges.push({
          start: idx,
          end: idx + u.rawUrl.length,
          reasonId: u.rawUrl.toLowerCase().includes(".apk") ? "apk_trap" : "suspicious_url",
        });
      }
    }
  }

  const hasFinancialContext = FINANCIAL_CONTEXT_REGEX.test(text);
  if (urls.length === 0 && triggeredRules.size === 0 && !hasFinancialContext) {
    const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));
    return {
      riskScore: 0,
      verdict: "SAFE",
      isPlainCasualText: true,
      mlProbability: 0,
      topDrivers: [],
      flags: [],
      urls: [],
      highlights: [],
      elapsedMs,
      mlMetrics: modelWeights.metrics,
    };
  }

  const maxUrlRisk = urls.reduce((max, u) => Math.max(max, u.urlRisk), 0);

  let combinedScore = Math.round(
    mlResult.mlProbability * 0.45 + Math.min(100, ruleScore + maxUrlRisk) * 0.55
  );

  if (
    triggeredRules.has("apk_trap") ||
    triggeredRules.has("upfront_fee") ||
    triggeredRules.has("typosquatting")
  ) {
    combinedScore = Math.max(combinedScore, 76);
  }

  if (SAFETY_ADVISORY_REGEX.test(text) && urls.every((u) => u.isOfficial)) {
    combinedScore = Math.min(combinedScore, 15);
    triggeredRules.clear();
  }

  combinedScore = Math.max(0, Math.min(100, combinedScore));

  let verdict = "SAFE";
  if (combinedScore >= 60) verdict = "HIGH_RISK";
  else if (combinedScore >= 28) verdict = "CAUTION";

  highlightRanges.sort((a, b) => a.start - b.start);
  const mergedHighlights = [];
  for (const range of highlightRanges) {
    if (
      mergedHighlights.length === 0 ||
      range.start >= mergedHighlights[mergedHighlights.length - 1].end
    ) {
      mergedHighlights.push(range);
    }
  }

  const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

  return {
    riskScore: combinedScore,
    verdict,
    isPlainCasualText: false,
    mlProbability: mlResult.mlProbability,
    topDrivers: mlResult.topDrivers,
    flags: Array.from(triggeredRules),
    urls,
    highlights: mergedHighlights,
    elapsedMs,
    mlMetrics: modelWeights.metrics,
  };
}

export async function analyzeFileLocally(file) {
  const startTime = performance.now();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const lowerName = file.name.toLowerCase();

  const headerSlice = bytes.slice(0, 12);
  const headerStr = new TextDecoder("latin1").decode(headerSlice);

  let magicType = "Plain Text / Unknown";
  if (headerStr.startsWith("%PDF-")) {
    magicType = `PDF Document (${headerStr.slice(0, 8).trim()})`;
  } else if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    magicType = "ZIP / APK Archive (PK Header)";
  } else if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    magicType = "Windows Executable (MZ Header)";
  } else if (
    headerStr.toLowerCase().includes("<html") ||
    headerStr.toLowerCase().includes("<script")
  ) {
    magicType = "HTML / Script Payload";
  }

  const triggeredRules = new Set();
  const pdfTags = [];
  let fileRisk = 0;
  let isSpoofed = false;

  if (/\.(pdf|doc|docx|jpg|png)\.(apk|exe|bat|cmd|scr|vbs|js|msi|html|htm)$/i.test(lowerName)) {
    triggeredRules.add("spoofed_file_ext");
    isSpoofed = true;
    fileRisk += 70;
  }

  if (/\.(apk|exe|bat|cmd|scr|vbs|msi|ps1)$/i.test(lowerName)) {
    triggeredRules.add("dangerous_file_ext");
    fileRisk += 65;
  }

  if (lowerName.endsWith(".pdf") && !headerStr.startsWith("%PDF-")) {
    triggeredRules.add("spoofed_file_ext");
    isSpoofed = true;
    fileRisk += 75;
  }

  const scanLimit = Math.min(bytes.length, 2 * 1024 * 1024);
  const decodedContent = new TextDecoder("latin1").decode(bytes.slice(0, scanLimit));

  if (headerStr.startsWith("%PDF-") || lowerName.endsWith(".pdf")) {
    if (/\/JavaScript\b|\/JS\b/i.test(decodedContent)) {
      pdfTags.push("/JavaScript");
      triggeredRules.add("harmful_pdf_script");
      fileRisk += 50;
    }
    if (/\/OpenAction\b|\/AA\b/i.test(decodedContent)) {
      pdfTags.push("/OpenAction (Auto-Run)");
      triggeredRules.add("harmful_pdf_script");
      fileRisk += 35;
    }
    if (/\/Launch\b/i.test(decodedContent)) {
      pdfTags.push("/Launch Command");
      triggeredRules.add("harmful_pdf_script");
      fileRisk += 55;
    }
    if (/\/EmbeddedFile\b/i.test(decodedContent)) {
      pdfTags.push("/EmbeddedFile");
      triggeredRules.add("harmful_pdf_script");
      fileRisk += 30;
    }
  }

  const uriMatches = [...decodedContent.matchAll(/\/URI\s*\(([^)]+)\)/gi)].map((m) => m[1]);
  const combinedLinkText = `${uriMatches.join(" ")} ${decodedContent.replace(/[^\x20-\x7E\n]/g, " ")}`;
  const { inspected: urls, urlFlags } = inspectUrlsStatically(combinedLinkText);

  if (urls.some((u) => !u.isOfficial && u.issues.length > 0)) {
    triggeredRules.add("pdf_malicious_link");
  }
  urlFlags.forEach((f) => triggeredRules.add(f));

  const printableText = decodedContent
    .replace(/[^\x20-\x7E\n]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 6000);
  const mlResult = runLocalMLModel(printableText);

  for (const rule of PATTERN_RULES) {
    if (rule.regex.test(printableText)) {
      triggeredRules.add(rule.id);
      fileRisk += Math.round(rule.weight * 0.6);
    }
  }

  const maxUrlRisk = urls.reduce((max, u) => Math.max(max, u.urlRisk), 0);
  let combinedScore = Math.max(
    fileRisk,
    Math.round(mlResult.mlProbability * 0.35 + (fileRisk + maxUrlRisk) * 0.65)
  );

  if (
    triggeredRules.has("spoofed_file_ext") ||
    triggeredRules.has("harmful_pdf_script") ||
    triggeredRules.has("dangerous_file_ext")
  ) {
    combinedScore = Math.max(combinedScore, 80);
  }

  combinedScore = Math.max(0, Math.min(100, combinedScore));

  let verdict = "SAFE";
  if (combinedScore >= 60) verdict = "HIGH_RISK";
  else if (combinedScore >= 28) verdict = "CAUTION";

  const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

  return {
    riskScore: combinedScore,
    verdict,
    isPlainCasualText: false,
    mlProbability: mlResult.mlProbability,
    topDrivers: mlResult.topDrivers,
    flags: Array.from(triggeredRules),
    urls,
    highlights: [],
    elapsedMs,
    mlMetrics: modelWeights.metrics,
    fileInfo: {
      name: file.name,
      sizeKB: Math.max(1, Math.round(bytes.length / 1024)),
      magicType,
      pdfTags,
      isSpoofed,
    },
  };
}

export function createSyntheticTestFile(type) {
  let content = "";
  let filename = "";

  if (type === "malicious_pdf") {
    filename = "PM_Mudra_Sanction_Letter.pdf";
    content = `%PDF-1.4
1 0 obj << /Type /Catalog /OpenAction 2 0 R >> endobj
2 0 obj << /S /JavaScript /JS (app.alert('Verify KYC')) >> endobj
3 0 obj << /Type /Action /S /URI /URI (http://rbi-mudra-demo.xyz/claim.apk) >> endobj
(Congratulations! Your Rs 2,00,000 loan is sanctioned. Pay Rs 499 processing fee via UPI immediately.)`;
  } else if (type === "spoofed_apk") {
    filename = "Loan_Approval_Letter.pdf.apk";
    content = `PK\x03\x04FAKE_APK_ARCHIVE_SIMULATION_ONLY_AndroidManifest.xml`;
  } else {
    filename = "HDFC_Official_Loan_Statement_Dec2026.pdf";
    content = `%PDF-1.7
1 0 obj << /Type /Catalog >> endobj
2 0 obj << /Type /Action /S /URI /URI (https://www.hdfcbank.com/personal/borrow) >> endobj
(HDFC Bank Official Statement: Your EMI of Rs 8,450 was received. Never share OTP or pay upfront fees.)`;
  }

  const encoder = new TextEncoder();
  const buf = encoder.encode(content).buffer;
  return {
    name: filename,
    arrayBuffer: async () => buf,
  };
}