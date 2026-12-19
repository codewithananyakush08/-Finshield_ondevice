import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  FileText,
  Globe,
  Image as ImageIcon,
  Lock,
  PhoneCall,
  Send,
  ShieldCheck,
  Star,
  WifiOff,
} from "lucide-react";
import modelWeights from "../data/model_weights.json";
import { getLatestFiveReviews, saveUserReview } from "../db/localDb";

export function TrustMetricsBar({ totalScans }) {
  const stats = [
    { label: "PYTHON_ML_ACCURACY", value: `${modelWeights.metrics.accuracy}%` },
    { label: "LOCAL_LANGUAGES", value: "20 States" },
    { label: "CLOUD_DATA_SENT", value: "0 Bytes" },
    { label: "DEVICE_SCANS_RUN", value: `${totalScans}+` },
  ];

  return (
    <section className="w-full bg-[#070D1A] border-b border-slate-800/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div key={i} className="text-center md:text-left border-l-2 border-emerald-500/40 pl-3">
            <p className="font-mono text-[10px] text-slate-400 tracking-wider">{s.label}</p>
            <p className="font-mono text-lg sm:text-xl font-bold text-emerald-400">{s.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  { Icon: Globe, title: "20 Regional Languages + Voice", desc: "Explanations & audio readouts across 20 Indian languages so every state user understands clearly." },
  { Icon: Cpu, title: "On-Device Python AI + XAI", desc: "Scikit-learn TF-IDF model runs locally in browser with exact trigger highlighting." },
  { Icon: FileText, title: "PDF & APK Malware Scan", desc: "Detects hidden /JavaScript, /OpenAction, and spoofed .pdf.apk magic bytes without opening." },
  { Icon: ImageIcon, title: "Offline Screenshot OCR", desc: "Reads WhatsApp loan offer screenshots locally using Tesseract WASM." },
  { Icon: WifiOff, title: "Installable Offline PWA", desc: "Works even with mobile data turned off after first load; history stays in IndexedDB." },
  { Icon: PhoneCall, title: "Golden-Hour 1930 Helper", desc: "Generates copy-ready cyber fraud summaries & downloadable WhatsApp family alert cards." },
];

const FAQS = [
  { q: "Does FinShield upload my personal SMS, links, or PDFs to any server?", a: "Never. All ML inference, URL parsing, OCR, and PDF byte scanning happen 100% locally inside your browser (0 KB uploaded)." },
  { q: "Are suspicious links opened or clicked during scanning?", a: "No. Our engine performs static string & Levenshtein distance checks only—zero HTTP requests are made to any link." },
  { q: "How does it work without internet?", a: "As an Offline-First PWA, the Service Worker caches the app, AI weights, and 20 languages locally on your device." },
];

export default function TrustAndFeedback() {
  const [reviews, setReviews] = useState([]);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    getLatestFiveReviews().then(setReviews).catch(() => {});
  }, []);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : "4.8";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    await saveUserReview({ name, rating, comment });
    const updated = await getLatestFiveReviews();
    setReviews(updated);
    setName("");
    setComment("");
    setRating(5);
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <div className="space-y-10 pt-4">
      {/* 1. 6 Feature Capabilities Grid */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h3 className="font-mono text-base font-bold text-white">Platform Capabilities</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map(({ Icon, title, desc }, i) => (
            <div key={i} className="p-4 rounded-xl bg-[#0B1221] border border-slate-800 hover:border-emerald-500/40 transition">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-3">
                <Icon className="w-4 h-4 text-emerald-400" />
              </div>
              <h4 className="text-sm font-bold text-white mb-1">{title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Feedback Form + Latest 5 Ratings */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-[#0B1221] border border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="md:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-sm font-bold text-white">USER_TRUST_FEEDBACK</h3>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
              ★ {avgRating} / 5.0
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Solved your issue? Rate your experience—stored locally on device.
          </p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)} className="p-1">
                  <Star className={`w-5 h-5 ${n <= rating ? "text-amber-400 fill-amber-400" : "text-slate-600"}`} />
                </button>
              ))}
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name / City (Optional)"
              className="w-full rounded-lg border border-slate-700 bg-[#050A14] px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how FinShield helped you..."
              className="w-full rounded-lg border border-slate-700 bg-[#050A14] px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400 resize-none"
            />
            <button
              type="submit"
              disabled={!comment.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-mono text-xs font-bold hover:bg-emerald-400 hover:scale-[1.03] hover:shadow-[0_0_28px_rgba(16,185,129,0.5)] active:scale-95 disabled:opacity-40 transition"
            >
              <Send className="w-3.5 h-3.5" />
              {submitted ? "RATING_SAVED!" : "SUBMIT_RATING"}
            </button>
          </form>
        </div>

        <div className="md:col-span-7 space-y-2.5">
          <p className="font-mono text-xs font-bold text-slate-400">RATINGS</p>
          {reviews.map((r, idx) => (
            <div key={r.id ?? idx} className="p-3 rounded-xl bg-[#050A14] border border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">{r.name}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">{r.tag}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{r.comment}</p>
              </div>
              <span className="font-mono text-xs font-bold text-amber-400 shrink-0">★ {r.rating}/5</span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 3-Question Security FAQ */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 mb-2">
          <Lock className="w-4 h-4 text-emerald-400" />
          <h3 className="font-mono text-sm font-bold text-white">PRIVACY_&_SECURITY_FAQ</h3>
        </div>
        {FAQS.map((item, i) => (
          <div key={i} className="rounded-xl bg-[#0B1221] border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
              className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-semibold text-white hover:bg-slate-800/40"
            >
              <span>{item.q}</span>
              {openFaq === i ? <ChevronUp className="w-4 h-4 text-emerald-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>
            {openFaq === i && <p className="px-4 pb-3 text-xs text-slate-400 leading-relaxed">{item.a}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}