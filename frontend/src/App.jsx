import { useEffect, useRef, useState } from "react";
import TrustAndFeedback, { TrustMetricsBar } from "./components/TrustAndFeedback";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Download,
  FileText,
  FileUp,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Lock,
  MessageSquareWarning,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Terminal,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import HeroIllustration from "./components/HeroIllustration";
import {
  analyzeFileLocally,
  analyzeMessageLocally,
  createSyntheticTestFile,
  validateScanInput,
} from "./engine/analyzer";
import {
  createSyntheticScamScreenshot,
  extractTextFromImageLocally,
} from "./engine/ocrEngine";
import {
  getFlagText,
  getSafeNextSteps,
  getVerdictLabel,
  LANGUAGES,
} from "./data/translations";
import { SYNTHETIC_SAMPLES } from "./data/samples";
import { VERIFIED_DIRECTORY } from "./data/banks";
import {
  build1930ComplaintSummary,
  buildWhatsAppShareText,
  downloadSafetyAlertPNG,
} from "./utils/alertCard";
import {
  clearLocalHistory,
  getLocalHistory,
  saveLocalScan,
} from "./db/localDb";

function CircularThreatRing({ score, verdict }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const ringColor =
    verdict === "HIGH_RISK"
      ? "#EF4444"
      : verdict === "CAUTION"
      ? "#F59E0B"
      : "#10B981";

  const glowClass =
    verdict === "HIGH_RISK"
      ? "drop-shadow-[0_0_12px_rgba(239,68,68,0.55)]"
      : verdict === "CAUTION"
      ? "drop-shadow-[0_0_12px_rgba(245,158,11,0.45)]"
      : "drop-shadow-[0_0_12px_rgba(16,185,129,0.45)]";

  return (
    <div className="relative flex items-center justify-center w-28 h-28 shrink-0">
      <svg className={`w-28 h-28 -rotate-90 ${glowClass}`} viewBox="0 0 112 112">
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="#1E293B"
          strokeWidth="10"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-bold text-white">
          {score}%
        </span>
        <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
          THREAT
        </span>
      </div>
    </div>
  );
}

function renderHighlightedText(text, highlights) {
  if (!highlights || highlights.length === 0) return <span>{text}</span>;

  const parts = [];
  let cursor = 0;

  highlights.forEach((h, idx) => {
    if (h.start > cursor) {
      parts.push(<span key={`t-${idx}`}>{text.slice(cursor, h.start)}</span>);
    }
    parts.push(
      <mark
        key={`h-${idx}`}
        title={`Flagged: ${h.reasonId.replace("_", " ")}`}
        className="bg-red-500/25 text-red-200 border-b-2 border-red-500 px-1 py-0.5 rounded-sm font-semibold"
      >
        {text.slice(h.start, h.end)}
      </mark>
    );
    cursor = h.end;
  });

  if (cursor < text.length) {
    parts.push(<span key="t-end">{text.slice(cursor)}</span>);
  }

  return <>{parts}</>;
}

export default function App() {
  const scannerRef = useRef(null);
  const historyRef = useRef(null);

  const [inputMode, setInputMode] = useState("sms");
  const [inputText, setInputText] = useState("");
  const [inputError, setInputError] = useState("");
  const [language, setLanguage] = useState("en");
  const [activeTab, setActiveTab] = useState("overview");
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [ocrProgress, setOcrProgress] = useState(null);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState(null);
  const [showBanksModal, setShowBanksModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [bankQuery, setBankQuery] = useState("");
  const [copiedAlert, setCopiedAlert] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    getLocalHistory().then(setHistory).catch(() => {});

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setShowGuideModal(true);
    }
  };

  const stopSpeech = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const persistScan = async (previewLabel, analysis) => {
    try {
      await saveLocalScan({
        preview: previewLabel,
        riskScore: analysis.riskScore,
        verdict: analysis.verdict,
        flags: analysis.flags,
        language,
      });
      const updated = await getLocalHistory();
      setHistory(updated);
    } catch {
      // safe ignore
    }
  };

  const playScanAnimation = async () => {
    setIsScanning(true);
    const stages = [
      "[01] Tokenizing payload locally in sandbox...",
      "[02] Running Python TF-IDF classifier...",
      "[03] Checking Levenshtein spoofing & magic bytes...",
    ];
    for (const s of stages) {
      setScanStage(s);
      await new Promise((r) => setTimeout(r, 170));
    }
    setIsScanning(false);
    setScanStage("");
  };

  const runAnalysis = async (textToAnalyze = inputText, sourceLabel = null, modeOverride = null) => {
    stopSpeech();
    const activeMode = modeOverride || inputMode;
    const check = validateScanInput(textToAnalyze, activeMode);
    if (!check.valid) {
      setInputError(check.error);
      return;
    }
    setInputError("");

    await playScanAnimation();
    const analysis = analyzeMessageLocally(textToAnalyze);
    setResult({ ...analysis, rawText: textToAnalyze });
    setActiveTab("overview");
    await persistScan(sourceLabel || textToAnalyze, analysis);
  };

  const handleFileCheck = async (fileObj) => {
    if (!fileObj) return;
    stopSpeech();
    setInputError("");
    await playScanAnimation();
    const analysis = await analyzeFileLocally(fileObj);
    setResult({ ...analysis, rawText: "" });
    setActiveTab("overview");
    await persistScan(`[FILE] ${fileObj.name}`, analysis);
  };

  const handleImageOCR = async (imageFile, previewUrl = null) => {
    if (!imageFile) return;
    stopSpeech();
    setInputError("");
    setOcrPreviewUrl(previewUrl || URL.createObjectURL(imageFile));
    setOcrProgress(5);
    try {
      const extractedText = await extractTextFromImageLocally(imageFile, (pct) =>
        setOcrProgress(Math.max(10, pct))
      );
      setOcrProgress(null);
      if (extractedText.trim()) {
        setInputText(extractedText);
        await runAnalysis(extractedText, `[OCR] ${extractedText.slice(0, 80)}`, "sms");
      } else {
        setInputError("Could not extract clear text from image.");
      }
    } catch {
      setOcrProgress(null);
      setInputError("OCR failed locally. Try a clearer screenshot.");
    }
  };

  const handleSyntheticScreenshot = async () => {
    const { file, previewUrl } = await createSyntheticScamScreenshot();
    await handleImageOCR(file, previewUrl);
  };

  const handleSampleClick = (sampleText) => {
    setInputMode("sms");
    setInputText(sampleText);
    runAnalysis(sampleText, null, "sms");
  };

  const handleSpeak = () => {
    if (!("speechSynthesis" in window) || !result) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    const langObj = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];
    const verdictText = getVerdictLabel(result.verdict, language).title;
    const reasonsText =
      result.flags.length > 0
        ? result.flags.map((f) => getFlagText(f, language)).join(" ")
        : getSafeNextSteps(result.verdict, language)[0];

    const utterance = new SpeechSynthesisUtterance(`${verdictText}. ${reasonsText}`);
    utterance.lang = langObj.speechLang;
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopyFamilyAlert = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(buildWhatsAppShareText(result, language));
    setCopiedAlert(true);
    setTimeout(() => setCopiedAlert(false), 2500);
  };

  const handleCopy1930Report = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(build1930ComplaintSummary(result));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2500);
  };

  const handleClear = () => {
    stopSpeech();
    setInputText("");
    setInputError("");
    setResult(null);
    setOcrPreviewUrl(null);
    setOcrProgress(null);
  };

  const handleClearHistory = async () => {
    await clearLocalHistory();
    setHistory([]);
  };

  const selectedLangObj = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];
  const filteredDirectory = VERIFIED_DIRECTORY.filter(
    (b) =>
      b.name.toLowerCase().includes(bankQuery.toLowerCase()) ||
      b.domain.toLowerCase().includes(bankQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen w-full bg-[#050A14] cyber-grid-bg text-slate-100 flex flex-col">
      {/* 1. CYBER COMMAND NAVBAR */}
      <header className="w-full bg-[#070D1A]/90 backdrop-blur-md border-b border-emerald-500/20 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.25)]">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-base sm:text-lg tracking-tight text-white">
                  FINSHIELD<span className="text-emerald-400">_OS</span>
                </span>
                <span className="hidden sm:inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  FIN07
                </span>
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 font-mono text-xs text-slate-300">
            <button
              type="button"
              onClick={() => scannerRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="hover:text-emerald-400 transition"
            >
              /scanner
            </button>
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="hover:text-emerald-400 transition"
            >
              /architecture
            </button>
            <button
              type="button"
              onClick={() => setShowBanksModal(true)}
              className="hover:text-emerald-400 transition"
            >
              /banks_1930
            </button>
            <button
              type="button"
              onClick={() => historyRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="hover:text-emerald-400 transition"
            >
              /logs ({history.length})
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBanksModal(true)}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 font-mono text-xs text-emerald-400"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>1930</span>
            </button>

            <button
              type="button"
              onClick={handleInstallApp}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 font-mono text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>INSTALL_APP</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              aria-label="System Architecture"
              className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:border-emerald-500/50 transition"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-semibold border ${
                isOnline
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-300"
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span className="hidden sm:inline">{isOnline ? "SANDBOX_READY" : "OFFLINE_MODE"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. CYBER HERO SECTION (Terminal Intro + Animated Threat Radar) */}
      <section className="w-full border-b border-slate-800/80 bg-gradient-to-b from-[#071021] to-[#050A14]">
        <div className="max-w-6xl
         mx-auto px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 font-mono text-xs text-emerald-300">
              <Terminal className="w-3.5 h-3.5" />
              <span>ZERO_CLOUD_SANDBOX • 20_LANGUAGES • MALWARE_&_PHISH_SHIELD</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Neutralize Fake Loan{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
                Phishing &amp; Malware
              </span>{" "}
              Before You Click<span className="animate-cursor text-emerald-400">_</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-400 max-w-xl leading-relaxed">
              An on-device cybersecurity sandbox built for smartphone users. Inspect suspicious loan SMS, spoofed bank links, malicious <code className="font-mono text-xs text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">.apk</code> / <code className="font-mono text-xs text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded">.pdf</code> payloads, and WhatsApp screenshots with <strong className="text-slate-200">0 KB uploaded</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scannerRef.current?.scrollIntoView({ behavior: "smooth" })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-mono text-xs sm:text-sm font-bold hover:bg-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.35)] transition"
              >
                <Zap className="w-4 h-4" />
                <span>LAUNCH_LOCAL_SCAN</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowBanksModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs sm:text-sm font-semibold text-slate-200 hover:border-cyan-400/50 transition"
              >
                <Building2 className="w-4 h-4 text-cyan-400" />
                <span>OFFICIAL_BANKS_1930</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <HeroIllustration />
            <TrustMetricsBar totalScans={history.length} />
          </div>
        </div>
      </section>

      {/* 3. CENTERED THREAT SCANNER CONSOLE */}
      <main ref={scannerRef} className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 space-y-8">
        {/* Scanner Card with Animated Scanning Sweep */}
        <div className="relative bg-[#0B1221]/95 border border-slate-700/80 rounded-2xl p-5 sm:p-7 shadow-[0_0_40px_rgba(6,182,212,0.08)] overflow-hidden">
          {/* Scanning Laser Overlay when analyzing */}
          {isScanning && (
            <div className="absolute inset-0 z-20 bg-[#050A14]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6">
              <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_18px_#10B981] animate-scan-sweep" />
              <div className="w-12 h-12 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mb-4" />
              <p className="font-mono text-xs sm:text-sm font-bold text-emerald-400 tracking-wide">
                {scanStage}
              </p>
              <p className="font-mono text-[11px] text-slate-400 mt-1">
                ZERO_NETWORK_MODE • SANDBOXED_EXECUTION
              </p>
            </div>
          )}

          {/* Top Bar: 4 Threat Vector Modes + 20 Languages */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800 mb-5">
            <div className="inline-flex rounded-lg bg-[#050A14] p-1 border border-slate-800 self-start overflow-x-auto max-w-full">
              {[
                { id: "sms", label: "SMS / Phish", Icon: MessageSquareWarning },
                { id: "url", label: "URL / Link", Icon: Globe },
                { id: "file", label: "PDF / Malware", Icon: FileText },
                { id: "ocr", label: "Screenshot", Icon: ImageIcon },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setInputMode(id);
                    setInputError("");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-semibold rounded-md transition whitespace-nowrap ${
                    inputMode === id
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <select
              aria-label="Select Regional Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#050A14] px-3 py-1.5 text-xs font-semibold text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-slate-900 text-slate-100">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {inputMode === "ocr" ? (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-700 rounded-xl bg-[#050A14]/80 hover:border-emerald-500/60 cursor-pointer transition p-4 text-center">
                <ImageIcon className="w-7 h-7 text-cyan-400 mb-2" />
                <span className="text-sm font-semibold text-white">
                  Upload WhatsApp / SMS Scam Screenshot
                </span>
                <span className="font-mono text-xs text-slate-400 mt-1">
                  Tesseract WASM extracts payload text locally &amp; checks for phishing
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const img = e.target.files?.[0];
                    if (img) handleImageOCR(img);
                    e.target.value = "";
                  }}
                />
              </label>

              {ocrProgress !== null && (
                <div className="p-3 rounded-xl bg-[#050A14] border border-emerald-500/30 space-y-1.5">
                  <div className="flex justify-between text-xs font-mono font-semibold text-emerald-400">
                    <span>[OCR_WASM] DECODING_PIXELS...</span>
                    <span>{ocrProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-200"
                      style={{ width: `${ocrProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {ocrPreviewUrl && (
                <div className="rounded-xl border border-slate-700 overflow-hidden bg-black/40">
                  <img src={ocrPreviewUrl} alt="Screenshot preview" className="w-full max-h-48 object-contain" />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="font-mono text-xs text-slate-400">Simulate Attack Image:</span>
                <button
                  type="button"
                  onClick={handleSyntheticScreenshot}
                  className="font-mono text-xs px-3.5 py-1.5 rounded-lg border bg-red-500/10 border-red-500/40 text-red-300 font-semibold hover:bg-red-500/20 transition"
                >
                  &gt; GENERATE_FAKE_WHATSAPP_PNG
                </button>
              </div>
            </div>
          ) : inputMode === "file" ? (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-700 rounded-xl bg-[#050A14]/80 hover:border-emerald-500/60 cursor-pointer transition p-4 text-center">
                <FileUp className="w-7 h-7 text-cyan-400 mb-2" />
                <span className="text-sm font-semibold text-white">
                  Drop Suspect PDF, APK, or Executable Here
                </span>
                <span className="font-mono text-xs text-slate-400 mt-1">
                  Inspects Magic Bytes (%PDF/PK/MZ), /JavaScript, /OpenAction &amp; /URI
                </span>
                <input
                  type="file"
                  accept=".pdf,.apk,.txt,.zip,.doc,.docx,.exe,.html"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileCheck(f);
                    e.target.value = "";
                  }}
                />
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-mono text-xs text-slate-400 mr-1">Malware Simulations:</span>
                <button
                  type="button"
                  onClick={() => handleFileCheck(createSyntheticTestFile("malicious_pdf"))}
                  className="font-mono text-xs px-3 py-1.5 rounded-lg border bg-red-500/10 border-red-500/40 text-red-300 hover:bg-red-500/20 transition"
                >
                  Harmful_Loan.pdf (/JS)
                </button>
                <button
                  type="button"
                  onClick={() => handleFileCheck(createSyntheticTestFile("spoofed_apk"))}
                  className="font-mono text-xs px-3 py-1.5 rounded-lg border bg-red-500/10 border-red-500/40 text-red-300 hover:bg-red-500/20 transition"
                >
                  Trojan.pdf.apk
                </button>
                <button
                  type="button"
                  onClick={() => handleFileCheck(createSyntheticTestFile("clean_pdf"))}
                  className="font-mono text-xs px-3 py-1.5 rounded-lg border bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20 transition"
                >
                  Clean_Bank.pdf
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                {inputMode === "url" ? (
                  <div className="flex items-center rounded-xl border border-slate-700 bg-[#050A14] px-4 py-1.5 focus-within:border-emerald-400 transition">
                    <span className="font-mono text-xs text-emerald-400 mr-2">&gt;_</span>
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => {
                        setInputText(e.target.value);
                        setInputError("");
                      }}
                      placeholder="http://hdfc1oan-verify.click/kyc.apk (Never opened or fetched)"
                      className="w-full bg-transparent py-2.5 text-sm text-emerald-100 placeholder:text-slate-500 focus:outline-none font-mono"
                    />
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      setInputError("");
                    }}
                    placeholder="> Paste suspicious loan SMS or WhatsApp payload here... (100% sandboxed on-device)"
                    className="w-full rounded-xl border border-slate-700 bg-[#050A14] p-4 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition resize-none font-mono"
                  />
                )}
              </div>

              {inputError && (
                <p className="mt-2 font-mono text-xs font-semibold text-red-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>[INPUT_ERR] {inputError}</span>
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-semibold text-slate-400 hover:text-white rounded-lg transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  CLEAR_BUFFER
                </button>

                <button
                  type="button"
                  onClick={() => runAnalysis(inputText)}
                  disabled={!inputText.trim() || isScanning}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-mono text-xs sm:text-sm font-bold hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(16,185,129,0.25)] transition"
                >
                  <Search className="w-4 h-4" />
                  RUN_THREAT_SCAN
                </button>
              </div>

              {/* Synthetic Quick Tests */}
              <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-slate-400 uppercase mr-1">
                  Test Vectors:
                </span>
                {SYNTHETIC_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSampleClick(sample.text)}
                    className={`font-mono text-[11px] px-2.5 py-1 rounded-md border font-medium transition ${
                      sample.type === "scam"
                        ? "bg-red-500/10 border-red-500/30 text-red-300 hover:bg-red-500/20"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20"
                    }`}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="mt-4 text-center font-mono text-[11px] text-slate-500">
            <Lock className="w-3 h-3 inline mr-1 text-emerald-500" />
            SANDBOX_GUARANTEE: 0 bytes transmitted over network. Static inspection only.
          </p>
        </div>

        {/* 4. THREAT INTELLIGENCE REPORT CARD */}
        {result && (
          <div className="bg-[#0B1221] border border-slate-700/80 rounded-2xl shadow-[0_0_35px_rgba(15,23,42,0.7)] overflow-hidden">
            {/* Circular Threat Ring + Headline + Telemetry Strip */}
            <div className="p-6 sm:p-8 flex flex-col items-center text-center border-b border-slate-800">
              <CircularThreatRing score={result.riskScore} verdict={result.verdict} />

              <span
                className={`mt-3 font-mono text-[11px] font-bold px-3 py-0.5 rounded border ${
                  result.verdict === "HIGH_RISK"
                    ? "bg-red-500/15 border-red-500/40 text-red-300"
                    : result.verdict === "CAUTION"
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                }`}
              >
                STATUS: {getVerdictLabel(result.verdict, language).badge}
              </span>

              <h2
                className={`mt-2.5 text-xl sm:text-2xl font-bold ${
                  result.verdict === "HIGH_RISK"
                    ? "text-red-400"
                    : result.verdict === "CAUTION"
                    ? "text-amber-300"
                    : "text-emerald-400"
                }`}
              >
                {getVerdictLabel(result.verdict, language).title}
              </h2>

              <div className="mt-5 w-full max-w-2xl rounded-xl bg-[#050A14] border border-slate-800 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left text-xs font-mono">
                <div>
                  <p className="text-[10px] text-slate-500">ENGINE</p>
                  <p className="font-semibold text-cyan-300 mt-0.5">
                    {result.fileInfo ? "BINARY+URI" : "TF-IDF+HEUR"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">CLOUD_UPLOAD</p>
                  <p className="font-semibold text-emerald-400 mt-0.5">0 BYTES</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">EXEC_TIME</p>
                  <p className="font-semibold text-slate-200 mt-0.5">{result.elapsedMs}ms</p>
                </div>
                <div className="flex items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => (result.rawText ? runAnalysis(result.rawText) : null)}
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>RE-SCAN</span>
                  </button>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleSpeak}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono text-xs font-semibold hover:border-emerald-400 transition"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-3.5 h-3.5 text-red-400 fill-red-400" />
                      STOP_AUDIO
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      VOICE ({selectedLangObj.label.split(" ")[0]})
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyFamilyAlert}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs font-semibold text-slate-200 hover:border-cyan-400 transition"
                >
                  {copiedAlert ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedAlert ? "COPIED!" : "COPY_ALERT"}
                </button>

                <button
                  type="button"
                  onClick={() => downloadSafetyAlertPNG(result, language)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs font-semibold text-slate-200 hover:border-cyan-400 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  ALERT_PNG
                </button>

                {result.verdict !== "SAFE" && (
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white font-mono text-xs font-bold hover:bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)] transition"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    1930_REPORT
                  </button>
                )}
              </div>
            </div>

            {/* Forensic Tabs */}
            <div className="flex border-b border-slate-800 bg-[#070D1A] px-6 gap-5 overflow-x-auto font-mono">
              {[
                { id: "overview", label: "01_TRIGGERS_&_GUIDANCE" },
                { id: "links", label: result.fileInfo ? "02_BINARY_&_URI_SCAN" : `02_URL_FORENSICS (${result.urls.length})` },
                { id: "ai", label: "03_AI_TELEMETRY" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-3.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                    activeTab === t.id
                      ? "border-emerald-400 text-emerald-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 text-left">
              {activeTab === "overview" && (
                <div className="space-y-5">
                  {result.fileInfo ? (
                    <div className="p-4 rounded-xl bg-[#050A14] border border-slate-800 space-y-2 text-xs font-mono">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-bold text-sm text-white">{result.fileInfo.name}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold">
                          {result.fileInfo.sizeKB} KB
                        </span>
                      </div>
                      <p className="text-slate-400">MAGIC_HEADER: {result.fileInfo.magicType}</p>
                      {result.fileInfo.pdfTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {result.fileInfo.pdfTags.map((tag, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 font-semibold">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p className="font-mono text-[11px] font-bold text-slate-400 uppercase mb-2">
                        PAYLOAD_INSPECTION (MALICIOUS_TOKENS_HIGHLIGHTED)
                      </p>
                      <div className="bg-[#050A14] border border-slate-800 rounded-xl p-4 text-sm leading-relaxed text-slate-200 break-words font-mono">
                        {renderHighlightedText(result.rawText, result.highlights)}
                      </div>
                    </div>
                  )}

                  <div>
                    <h3 className="text-sm font-bold text-white mb-2.5">
                      Threat Explanation ({selectedLangObj.label})
                    </h3>
                    {result.flags.length === 0 ? (
                      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                        <span>
                          {result.isPlainCasualText
                            ? "Plain / Non-Loan Text Detected — No loan offer, payment demand, or suspicious link found."
                            : "No fake-loan, harmful PDF script, APK sideloading, or upfront-fee patterns were detected."}
                        </span>
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {result.flags.map((flagId) => (
                          <li key={flagId} className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-slate-200">
                            <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                            <span>{getFlagText(flagId, language)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-800">
                    <h3 className="text-sm font-bold text-white mb-2.5">Safe Next Steps</h3>
                    <ul className="space-y-2">
                      {getSafeNextSteps(result.verdict, language).map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-300">
                          <span className="font-mono text-xs font-bold w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {activeTab === "links" && (
                <div className="space-y-3 font-mono">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Static string analysis only — links are never opened.</span>
                    <span className="text-emerald-400 font-bold">0_HTTP_REQUESTS</span>
                  </div>
                  {result.urls.length === 0 ? (
                    <div className="p-6 text-center bg-[#050A14] border border-slate-800 rounded-xl text-xs text-slate-500">
                      No embedded URLs found inside payload.
                    </div>
                  ) : (
                    result.urls.map((u, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-[#050A14] border border-slate-800 text-xs space-y-2">
                        <div className="flex flex-wrap justify-between gap-2">
                          <code className="text-cyan-300 font-semibold break-all">{u.rawUrl}</code>
                          <span className={`font-bold px-2 py-0.5 rounded ${u.isOfficial ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
                            {u.isOfficial ? "VERIFIED_DOMAIN" : `RISK_${u.urlRisk}/100`}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-4 text-slate-400">
                          <span>HOST: {u.hostname}</span>
                          <span>SCHEME: {u.protocol}</span>
                          <span>ENTROPY: {u.entropy}</span>
                        </div>
                        {u.issues.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {u.issues.map((iss, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30">
                                {iss}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "ai" && (
                <div className="space-y-4 text-xs font-mono">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { k: "ML_PROB", v: `${result.mlProbability}%` },
                      { k: "ACCURACY", v: `${result.mlMetrics.accuracy}%` },
                      { k: "PRECISION", v: `${result.mlMetrics.precision}%` },
                      { k: "RECALL", v: `${result.mlMetrics.recall}%` },
                    ].map((m, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#050A14] border border-slate-800">
                        <p className="text-slate-500">{m.k}</p>
                        <p className="text-base font-bold text-emerald-400 mt-0.5">{m.v}</p>
                      </div>
                    ))}
                  </div>
                  {result.topDrivers.length > 0 && (
                    <div>
                      <p className="text-slate-300 font-semibold mb-2">XAI_TOP_SCAM_TOKENS:</p>
                      <div className="flex flex-wrap gap-2">
                        {result.topDrivers.map((d, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded bg-[#050A14] border border-slate-700 text-cyan-300">
                            &quot;{d.term}&quot; (+{d.contribution.toFixed(2)})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. LOCAL INDEXEDDB SCAN LOGS */}
        <section ref={historyRef} className="bg-[#0B1221] border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 font-mono">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">LOCAL_DEVICE_LOGS (IndexedDB)</h3>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 hover:text-red-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                PURGE
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="font-mono text-xs text-slate-500">
              No logs recorded. History remains sandboxed inside your browser&apos;s IndexedDB.
            </p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#050A14] border border-slate-800 text-xs"
                >
                  <span className="truncate text-slate-300">{item.preview}</span>
                  <span
                    className={`font-bold shrink-0 px-2 py-0.5 rounded ${
                      item.verdict === "HIGH_RISK"
                        ? "bg-red-500/20 text-red-300"
                        : item.verdict === "CAUTION"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {item.riskScore}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <TrustAndFeedback />

      </main>

      {/* 6. CYBER FOOTER */}
      <footer className="w-full bg-[#070D1A] border-t border-slate-800 mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-3 gap-8 text-xs">
          <div>
            <p className="font-mono font-bold text-sm text-white mb-2">
              FINSHIELD<span className="text-emerald-400">_OS</span>
            </p>
            <p className="text-slate-400 leading-relaxed">
              Hackday 2.0 (FIN07). Zero-trust on-device inspector protecting users from fake loan apps, malicious PDFs, and phishing URLs across 20 Indian languages.
            </p>
          </div>
          <div className="font-mono">
            <p className="font-bold text-white mb-2">SCAN_MODULES</p>
            <ul className="space-y-1.5 text-slate-400">
              <li><button type="button" onClick={() => { setInputMode("sms"); scannerRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-emerald-400">&gt; SMS_PHISH_AI</button></li>
              <li><button type="button" onClick={() => { setInputMode("url"); scannerRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-emerald-400">&gt; STATIC_URL_PARSER</button></li>
              <li><button type="button" onClick={() => { setInputMode("file"); scannerRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-emerald-400">&gt; PDF_MALWARE_BYTES</button></li>
              <li><button type="button" onClick={() => { setInputMode("ocr"); scannerRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-emerald-400">&gt; OCR_IMAGE_SCAN</button></li>
            </ul>
          </div>
          <div className="font-mono">
            <p className="font-bold text-white mb-2">INCIDENT_RESPONSE</p>
            <ul className="space-y-1.5 text-slate-400">
              <li>RBI Sachet: <span className="text-cyan-300">sachet.rbi.org.in</span></li>
              <li>Cyber Helpline: <span className="text-red-400 font-bold">1930</span></li>
              <li>Portal: <span className="text-cyan-300">cybercrime.gov.in</span></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800/80 py-3 px-4 text-center font-mono text-[11px] text-slate-500">
          SIMULATION_ONLY (FIN07) • Uses synthetic data; never collects real OTPs, PINs, or credentials.
        </div>
      </footer>

      {/* MODALS */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-mono font-bold text-base text-emerald-400">SANDBOX_ARCHITECTURE</h3>
              <button type="button" onClick={() => setShowGuideModal(false)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p><strong className="text-white">1. Zero-Upload AI:</strong> Python Scikit-learn TF-IDF weights execute inside your browser—0 bytes ever touch a server.</p>
              <p><strong className="text-white">2. Malware &amp; Phishing Forensics:</strong> URLs are never opened; PDFs are dissected at binary level for <code className="text-red-400">/JavaScript</code> and spoofed <code className="text-red-400">.pdf.apk</code> headers.</p>
              <p><strong className="text-white">3. Offline Mobile App (PWA):</strong> Click Chrome&apos;s Install icon (or &quot;Add to Home Screen&quot;) to run completely offline.</p>
            </div>
          </div>
        </div>
      )}

      {showBanksModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#070D1A]">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <h3 className="font-mono font-bold text-sm sm:text-base text-white">VERIFIED_BANKS_&_1930_DIRECTORY</h3>
              </div>
              <button type="button" onClick={() => setShowBanksModal(false)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-800">
              <input
                type="text"
                value={bankQuery}
                onChange={(e) => setBankQuery(e.target.value)}
                placeholder="Search bank or portal (SBI, HDFC, RBI, 1930)..."
                className="w-full rounded-lg border border-slate-700 bg-[#050A14] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono"
              />
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {filteredDirectory.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-slate-800 bg-[#050A14] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{item.name}</span>
                      <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">{item.type}</span>
                    </div>
                    <p className="font-mono text-xs text-cyan-300 mt-0.5">Domain: {item.domain}</p>
                    <p className="text-xs text-slate-400 mt-1">{item.note}</p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0 self-start">
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>{item.helpline}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showReportModal && result && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-red-500/40 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-red-500/30 flex items-center justify-between bg-red-950/30">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-400" />
                <h3 className="font-mono font-bold text-red-300 text-sm sm:text-base">
                  GOLDEN_HOUR_1930_INCIDENT_REPORT
                </h3>
              </div>
              <button type="button" onClick={() => setShowReportModal(false)} className="p-1 rounded-lg text-red-300 hover:bg-red-900/40">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono">
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30">
                  <p className="font-bold text-red-300">01: CALL 1930</p>
                  <p className="text-slate-300 mt-1">Freeze scammer UPI/bank accounts fast.</p>
                </div>
                <div className="p-3 rounded-xl bg-[#050A14] border border-slate-800">
                  <p className="font-bold text-white">02: PURGE APK</p>
                  <p className="text-slate-400 mt-1">Turn off Wi-Fi &amp; uninstall unknown APKs.</p>
                </div>
                <div className="p-3 rounded-xl bg-[#050A14] border border-slate-800">
                  <p className="font-bold text-white">03: FILE PORTAL</p>
                  <p className="text-slate-400 mt-1">Submit summary on cybercrime.gov.in.</p>
                </div>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#050A14] border border-slate-800 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap leading-relaxed">
                {build1930ComplaintSummary(result)}
              </pre>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-800 bg-[#070D1A] flex justify-end gap-2 font-mono">
              <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-800">
                CLOSE
              </button>
              <button type="button" onClick={handleCopy1930Report} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-500">
                {copiedReport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedReport ? "COPIED!" : "COPY_1930_SUMMARY"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}