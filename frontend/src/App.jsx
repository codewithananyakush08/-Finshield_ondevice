import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileText,
  FileUp,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  MessageSquareWarning,
  PhoneCall,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Volume2,
  Wifi,
  WifiOff,
  X,
  Menu,
} from "lucide-react";
import HeroIllustration from "./components/HeroIllustration";
import {
  KpiStatsRow,
  RecentScansTable,
  ScanSummarySidebar,
} from "./components/SecurityDashboard";
import TrustAndFeedback from "./components/TrustAndFeedback";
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

  return (
    <div className="relative flex items-center justify-center w-28 h-28 shrink-0">
      <svg className="w-28 h-28 -rotate-90 drop-shadow-[0_0_12px_rgba(16,185,129,0.3)]" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r={radius} fill="none" stroke="#1E293B" strokeWidth="10" />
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
        <span className="font-mono text-2xl font-bold text-white">{score}%</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Risk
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

  if (cursor < text.length) parts.push(<span key="t-end">{text.slice(cursor)}</span>);
  return <>{parts}</>;
}

export default function App() {
  const scannerRef = useRef(null);
  const featuresRef = useRef(null);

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
      setHistory(await getLocalHistory());
    } catch {
      // safe ignore
    }
  };

  const playScanAnimation = async () => {
    setIsScanning(true);
    const stages = [
      "Tokenizing message locally...",
      "Running on-device AI classifier...",
      "Checking links, spoofing & magic bytes...",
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
    const check = validateScanInput(textToAnalyze, modeOverride || inputMode);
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
    await persistScan(`File: ${fileObj.name}`, analysis);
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
        await runAnalysis(extractedText, `Screenshot: ${extractedText.slice(0, 60)}`, "sms");
      } else {
        setInputError("Could not detect clear text from the uploaded screenshot.");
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
    <div className="min-h-screen w-full bg-[#040B11] text-slate-100 flex flex-col">
      {/* 1. CLEAN TOP NAVBAR (WebGuard Style) */}
      <header className="w-full bg-[#07111A]/95 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-[0_0_16px_rgba(16,185,129,0.45)]">
              <ShieldCheck className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <p className="font-bold text-base sm:text-lg leading-none text-white">
                FinShield
              </p>
              <p className="text-[11px] text-slate-400">Scam &amp; Malware Shield</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-300">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="text-emerald-400 transition"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scannerRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="hover:text-emerald-400 transition"
            >
              Dashboard &amp; Scanner
            </button>
            <button
              type="button"
              onClick={() => featuresRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="hover:text-emerald-400 transition"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => setShowBanksModal(true)}
              className="hover:text-emerald-400 transition"
            >
              Banks &amp; 1930
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleInstallApp}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:border-emerald-400 transition"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Install App</span>
            </button>

            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                isOnline
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-300"
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? "On-Device" : "Offline"}</span>
            </div>

            <button
              type="button"
              onClick={() => scannerRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="px-4 py-2  hidden sm:inline-flex rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.35)] transition"
            >
              Start Scanning
            </button>
<button
  type="button"
  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
  aria-label="Open Mobile Menu"
  className="md:hidden p-2 rounded-lg border border-slate-700 text-slate-200 hover:border-emerald-400"
>
  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
</button>

          </div>
        </div>
        {mobileMenuOpen && (
  <div className="md:hidden border-t border-slate-800 bg-[#07111A] px-6 py-4 space-y-3 text-sm font-semibold">
    <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); setMobileMenuOpen(false); }} className="block w-full text-left text-emerald-400">
      Home
    </button>
    <button type="button" onClick={() => { scannerRef.current?.scrollIntoView({ behavior: "smooth" }); setMobileMenuOpen(false); }} className="block w-full text-left text-slate-200">
      Dashboard &amp; Scanner
    </button>
    <button type="button" onClick={() => { featuresRef.current?.scrollIntoView({ behavior: "smooth" }); setMobileMenuOpen(false); }} className="block w-full text-left text-slate-200">
      Features &amp; Ratings
    </button>
    <button type="button" onClick={() => { setShowBanksModal(true); setMobileMenuOpen(false); }} className="block w-full text-left text-slate-200">
      Official Banks &amp; 1930
    </button>
    <button type="button" onClick={() => { setShowGuideModal(true); setMobileMenuOpen(false); }} className="block w-full text-left text-slate-200">
      Learn More
    </button>
    <button type="button" onClick={() => { handleInstallApp(); setMobileMenuOpen(false); }} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
      <Smartphone className="w-4 h-4" />
      Install App ({isOnline ? "On-Device Ready" : "Offline"})
    </button>
  </div>
)}
      </header>

      {/* 2. HERO SECTION (WebGuard + CYBERA Style) */}
      <section className="w-full border-b border-slate-800/80 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.12),_transparent_55%)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Smart • Fast • 100% On-Device • 20 Indian Languages</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              DIGITAL SCAM &amp;{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
                PHISHING DETECTION
              </span>{" "}
              SYSTEM
            </h1>

            <p className="text-sm sm:text-base text-slate-400 max-w-xl leading-relaxed">
              An on-device cybersecurity sandbox built for everyone. Inspect suspicious SMS, fake loan &amp; UPI offers, spoofed bank links, malicious <code className="text-emerald-300">.apk</code> / <code className="text-emerald-300">.pdf</code> files, and WhatsApp screenshots—with 0 KB uploaded.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scannerRef.current?.scrollIntoView({ behavior: "smooth" })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.4)] transition"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Start Scanning</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 bg-slate-900/60 text-sm font-semibold text-slate-200 hover:border-emerald-500/50 transition"
              >
                <HelpCircle className="w-4 h-4 text-emerald-400" />
                <span>Learn More</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* 3. LIVE DASHBOARD WORKSPACE (WebGuard Dashboard Layout) */}
      <main ref={scannerRef} className="max-w-7xl w-full mx-auto px-4 sm:px-12 py-8 flex-1 space-y-6">
        {/* 4 Live KPI Cards */}
        <KpiStatsRow history={history} />

        {/* 2-Column Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLS: Manual Scanner + Threat Report + Recent Scans Table */}
          <div className="lg:col-span-8 space-y-6">
            <div className="relative bg-[#0A131F] border border-slate-800 rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/60 hover:shadow-[0_0_25px_rgba(16,185,129,0.18)] p-5 sm:p-6 overflow-hidden">
              {isScanning && (
                <div className="absolute inset-0 z-20 bg-[#040B11]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6">
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_18px_#10B981] animate-scan-sweep" />
                  <div className="w-11 h-11 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mb-3" />
                  <p className="text-sm font-bold text-emerald-400">{scanStage}</p>
                  <p className="text-xs text-slate-400 mt-1">Running locally with 0 KB uploaded</p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800 mb-5">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-400" />
                    <span>Run a Manual Scan</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Inspect messages, URLs, PDFs, or screenshots locally in 20 languages
                  </p>
                </div>

                <select
                  aria-label="Select Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#040B11] px-3 py-2 text-xs font-semibold text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-slate-900">
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4 Mode Tabs */}
              <div className="inline-flex rounded-xl bg-[#040B11] p-1 border border-slate-800 mb-4 overflow-x-auto max-w-full">
                {[
                  { id: "sms", label: "SMS / Message", Icon: MessageSquareWarning },
                  { id: "url", label: "URL / Link", Icon: Globe },
                  { id: "file", label: "PDF / File", Icon: FileText },
                  { id: "ocr", label: "Screenshot", Icon: ImageIcon },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setInputMode(id);
                      setInputError("");
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition whitespace-nowrap ${
                      inputMode === id
                        ? "bg-emerald-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {inputMode === "ocr" ? (
                <div className="space-y-4">
                  <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-700 rounded-xl bg-[#040B11]/70 hover:border-emerald-500/60 cursor-pointer transition p-4 text-center">
                    <ImageIcon className="w-7 h-7 text-emerald-400 mb-2" />
                    <span className="text-sm font-semibold text-white">
                      Upload WhatsApp / SMS Screenshot
                    </span>
                    <span className="text-xs text-slate-400 mt-1">
                      Offline OCR extracts text locally and scans for threats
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
                    <div className="p-3 rounded-xl bg-[#040B11] border border-emerald-500/30 space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold text-emerald-400">
                        <span>Reading Screenshot Locally...</span>
                        <span>{ocrProgress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${ocrProgress}%` }} />
                      </div>
                    </div>
                  )}

                  {ocrPreviewUrl && (
                    <div className="rounded-xl border border-slate-800 overflow-hidden bg-black/30">
                      <img src={ocrPreviewUrl} alt="Screenshot preview" className="w-full max-h-44 object-contain" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSyntheticScreenshot}
                    className="text-xs px-3.5 py-2 rounded-lg border bg-red-500/10 border-red-500/30 text-red-300 font-semibold hover:bg-red-500/20 transition"
                  >
                    Test with Fake WhatsApp Screenshot
                  </button>
                </div>
              ) : inputMode === "file" ? (
                <div className="space-y-4">
                  <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-700 rounded-xl bg-[#040B11]/70 hover:border-emerald-500/60 cursor-pointer transition p-4 text-center">
                    <FileUp className="w-7 h-7 text-emerald-400 mb-2" />
                    <span className="text-sm font-semibold text-white">
                      Select PDF, APK, or Document to Inspect
                    </span>
                    <span className="text-xs text-slate-400 mt-1">
                      Checks Magic Bytes, /JavaScript, /OpenAction &amp; hidden links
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

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleFileCheck(createSyntheticTestFile("malicious_pdf"))}
                      className="text-xs px-3 py-1.5 rounded-lg border bg-red-500/10 border-red-500/30 text-red-300 hover:bg-red-500/20 transition"
                    >
                      Harmful Loan PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFileCheck(createSyntheticTestFile("spoofed_apk"))}
                      className="text-xs px-3 py-1.5 rounded-lg border bg-red-500/10 border-red-500/30 text-red-300 hover:bg-red-500/20 transition"
                    >
                      Spoofed .pdf.apk
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFileCheck(createSyntheticTestFile("clean_pdf"))}
                      className="text-xs px-3 py-1.5 rounded-lg border bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 transition"
                    >
                      Clean Bank PDF
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {inputMode === "url" ? (
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={inputText}
                        onChange={(e) => {
                          setInputText(e.target.value);
                          setInputError("");
                        }}
                        placeholder="Paste URL here (e.g. http://hdfc1oan-verify.click)..."
                        className="flex-1 rounded-xl border border-slate-700 bg-[#040B11] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => runAnalysis(inputText)}
                        disabled={!inputText.trim() || isScanning}
                        className="px-6 py-3 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 hover:scale-[1.03] hover:shadow-[0_0_28px_rgba(16,185,129,0.5)] active:scale-95 disabled:opacity-40 transition shrink-0"
                      >
                        Scan Now
                      </button>
                    </div>
                  ) : (
                    <>
                      <textarea
                        rows={4}
                        value={inputText}
                        onChange={(e) => {
                          setInputText(e.target.value);
                          setInputError("");
                        }}
                        placeholder="Paste suspicious SMS or WhatsApp message here... (Runs 100% locally)"
                        className="w-full rounded-xl border border-slate-700 bg-[#040B11] p-4 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition resize-none"
                      />
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={handleClear}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => runAnalysis(inputText)}
                          disabled={!inputText.trim() || isScanning}
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 disabled:opacity-40 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition"
                        >
                          <Search className="w-4 h-4" />
                          Scan Now
                        </button>
                      </div>
                    </>
                  )}

                  {inputError && (
                    <p className="mt-2.5 text-xs font-semibold text-red-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{inputError}</span>
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-400 mr-1">Quick Tests:</span>
                    {SYNTHETIC_SAMPLES.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleSampleClick(sample.text)}
                        className={`text-xs px-3 py-1 rounded-lg border font-medium transition ${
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
            </div>

            {/* Scan Result Card */}
            {result && (
              <div className="bg-[#0A131F] border border-slate-700 rounded-2xl overflow-hidden shadow-lg">
                <div className="p-6 flex flex-col sm:flex-row items-center gap-6 border-b border-slate-800">
                  <CircularThreatRing score={result.riskScore} verdict={result.verdict} />
                  <div className="flex-1 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          result.verdict === "HIGH_RISK"
                            ? "bg-red-500/20 text-red-300"
                            : result.verdict === "CAUTION"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {getVerdictLabel(result.verdict, language).badge}
                      </span>
                      <span className="text-xs text-slate-400">
                        Analyzed in {result.elapsedMs}ms • 0 KB Uploaded
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      {getVerdictLabel(result.verdict, language).title}
                    </h3>

                    <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={handleSpeak}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-white hover:border-emerald-400"
                      >
                        {isSpeaking ? <Square className="w-3.5 h-3.5 text-red-400 fill-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                        {isSpeaking ? "Stop" : "Listen"}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyFamilyAlert}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-emerald-400"
                      >
                        {copiedAlert ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedAlert ? "Copied" : "Copy Alert"}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSafetyAlertPNG(result, language)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-emerald-400"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Alert Card
                      </button>
                      {result.verdict !== "SAFE" && (
                        <button
                          type="button"
                          onClick={() => setShowReportModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 text-xs font-bold text-white hover:bg-red-500"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          1930 Report
                        </button>
                      )}
                      {result.rawText && (
                        <button
                          type="button"
                          onClick={() => runAnalysis(result.rawText)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 px-2"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Re-scan
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Result Tabs */}
                <div className="flex border-b border-slate-800 bg-[#07111A] px-5 gap-5 overflow-x-auto text-xs font-semibold">
                  {[
                    { id: "overview", label: "Scan Summary & Guidance" },
                    { id: "links", label: result.fileInfo ? "File & Link Forensics" : `Link Forensics (${result.urls.length})` },
                    { id: "ai", label: "AI Telemetry" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`py-3 border-b-2 transition whitespace-nowrap ${
                        activeTab === t.id
                          ? "border-emerald-400 text-emerald-400"
                          : "border-transparent text-slate-400 hover:text-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="p-5 text-left space-y-4">
                  {activeTab === "overview" && (
                    <>
                      {result.fileInfo ? (
                        <div className="p-3.5 rounded-xl bg-[#040B11] border border-slate-800 text-xs space-y-1.5">
                          <div className="flex justify-between font-bold text-white">
                            <span>{result.fileInfo.name}</span>
                            <span className="text-emerald-400">{result.fileInfo.sizeKB} KB</span>
                          </div>
                          <p className="text-slate-400 font-mono">Header: {result.fileInfo.magicType}</p>
                        </div>
                      ) : (
                        <div className="bg-[#040B11] border border-slate-800 rounded-xl p-4 text-sm leading-relaxed text-slate-200 break-words">
                          {renderHighlightedText(result.rawText, result.highlights)}
                        </div>
                      )}

                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Detected Signals ({selectedLangObj.label})
                        </h4>
                        {result.flags.length === 0 ? (
                          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                            <span>
                              {result.isPlainCasualText
                                ? "Plain / Non-Loan Text Detected — No scam pattern or suspicious link found."
                                : "No fake-loan, malicious PDF, APK, or upfront-fee signals detected."}
                            </span>
                          </div>
                        ) : (
                          result.flags.map((flagId) => (
                            <div key={flagId} className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-slate-200">
                              <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                              <span>{getFlagText(flagId, language)}</span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-800 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Recommended Next Steps
                        </h4>
                        {getSafeNextSteps(result.verdict, language).map((step, i) => (
                          <div key={i} className="flex items-start gap-2.5 text-sm text-slate-300">
                            <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activeTab === "links" && (
                    <div className="space-y-3 text-xs">
                      {result.urls.length === 0 ? (
                        <p className="text-slate-400 text-center py-4">No embedded links found.</p>
                      ) : (
                        result.urls.map((u, i) => (
                          <div key={i} className="p-3.5 rounded-xl bg-[#040B11] border border-slate-800 space-y-1.5">
                            <div className="flex justify-between gap-2">
                              <code className="font-mono text-cyan-300 break-all">{u.rawUrl}</code>
                              <span className={`font-bold ${u.isOfficial ? "text-emerald-400" : "text-red-400"}`}>
                                {u.isOfficial ? "Safe" : `Risk ${u.urlRisk}/100`}
                              </span>
                            </div>
                            <p className="text-slate-400 font-mono">
                              Host: {u.hostname} • {u.protocol} • Entropy: {u.entropy}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTab === "ai" && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      {[
                        { k: "ML Scam Prob.", v: `${result.mlProbability}%` },
                        { k: "Model Accuracy", v: `${result.mlMetrics.accuracy}%` },
                        { k: "Precision", v: `${result.mlMetrics.precision}%` },
                        { k: "Recall", v: `${result.mlMetrics.recall}%` },
                      ].map((m, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-[#040B11] border border-slate-800">
                          <p className="text-slate-400">{m.k}</p>
                          <p className="font-mono text-base font-bold text-emerald-400 mt-0.5">{m.v}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Recent Scans Table */}
            <RecentScansTable history={history} onClear={handleClearHistory} />
          </div>

          {/* RIGHT 4 COLS: Scan Summary Donut + Top Risky Categories + Engine Active */}
          <div className="lg:col-span-4">
            <ScanSummarySidebar history={history} />
          </div>
        </div>

        {/* Features, Local Reviews & FAQ */}
        <div ref={featuresRef}>
          <TrustAndFeedback />
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-[#07111A] border-t border-slate-800 mt-10 py-5 px-4 text-center text-xs text-slate-400">
        FinShield • Hackday 2.0 (FIN07). Runs 100% locally on synthetic data; never collects OTPs, PINs, or credentials. Verify lenders at{" "}
        <span className="text-emerald-400">sachet.rbi.org.in</span> or call <strong className="text-red-400">1930</strong>.
      </footer>

      {/* Modals (Learn More / Banks / 1930) */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0A131F] border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white">How FinShield Protects You</h3>
              <button type="button" onClick={() => setShowGuideModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <p><strong className="text-emerald-400">1. Zero-Upload AI:</strong> Python TF-IDF classifier runs locally inside your browser.</p>
              <p><strong className="text-emerald-400">2. Safe Static Inspection:</strong> Links are never opened, and PDFs are checked for hidden scripts and spoofed <code className="text-red-400">.pdf.apk</code> files.</p>
              <p><strong className="text-emerald-400">3. Offline PWA:</strong> Use Chrome&apos;s &quot;Install App / Add to Home Screen&quot; to run offline anytime.</p>
            </div>
          </div>
        </div>
      )}

      {showBanksModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0A131F] border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                Verified Banks &amp; 1930 Helplines
              </h3>
              <button type="button" onClick={() => setShowBanksModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-800">
              <input
                type="text"
                value={bankQuery}
                onChange={(e) => setBankQuery(e.target.value)}
                placeholder="Search SBI, HDFC, RBI, 1930..."
                className="w-full rounded-xl border border-slate-700 bg-[#040B11] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {filteredDirectory.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-slate-800 bg-[#040B11] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-white">{item.name}</span>
                    <p className="font-mono text-xs text-emerald-400 mt-0.5">{item.domain}</p>
                    <p className="text-xs text-slate-400 mt-1">{item.note}</p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 shrink-0 self-start">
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
          <div className="bg-[#0A131F] border border-red-500/40 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-red-500/30 flex items-center justify-between bg-red-950/30">
              <h3 className="font-bold text-red-300 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-400" />
                Golden-Hour 1930 Cyber Fraud Summary
              </h3>
              <button type="button" onClick={() => setShowReportModal(false)} className="text-red-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <pre className="p-3.5 rounded-xl bg-[#040B11] border border-slate-800 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap">
                {build1930ComplaintSummary(result)}
              </pre>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2 rounded-lg text-xs text-slate-400">
                Close
              </button>
              <button type="button" onClick={handleCopy1930Report} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold">
                {copiedReport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedReport ? "Copied!" : "Copy 1930 Summary"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}