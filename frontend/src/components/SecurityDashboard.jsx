import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";

export function KpiStatsRow({ history }) {
  const total = history.length;
  const safeCount = history.filter((h) => h.verdict === "SAFE").length;
  const cautionCount = history.filter((h) => h.verdict === "CAUTION").length;
  const dangerCount = history.filter((h) => h.verdict === "HIGH_RISK").length;

  const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const cards = [
    {
      title: "Total Scans",
      value: total,
      sub: "Stored locally on device",
      Icon: Activity,
      iconBox: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
    },
    {
      title: "Safe Messages",
      value: safeCount,
      sub: `${pct(safeCount)}% of scans`,
      Icon: CheckCircle2,
      iconBox: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    },
    {
      title: "Suspicious",
      value: cautionCount,
      sub: `${pct(cautionCount)}% of scans`,
      Icon: AlertTriangle,
      iconBox: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    },
    {
      title: "Dangerous",
      value: dangerCount,
      sub: `${pct(dangerCount)}% of scans`,
      Icon: ShieldAlert,
      iconBox: "bg-red-500/15 text-red-400 border-red-500/30",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ title, value, sub, Icon, iconBox }, i) => (
        <div
          key={i}
          className="bg-[#0A131F] border border-slate-800/90 hover:border-emerald-500/40 rounded-2xl p-4 sm:p-5 transition shadow-sm"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-400">{title}</span>
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${iconBox}`}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white font-mono">{value}</p>
          <p className="text-[11px] text-slate-500 mt-1">{sub}</p>
        </div>
      ))}
    </div>
  );
}

export function ScanSummarySidebar({ history }) {
  const total = history.length || 1;
  const safe = history.filter((h) => h.verdict === "SAFE").length;
  const caution = history.filter((h) => h.verdict === "CAUTION").length;
  const danger = history.filter((h) => h.verdict === "HIGH_RISK").length;

  const safePct = history.length ? Math.round((safe / total) * 100) : 75;
  const cautionPct = history.length ? Math.round((caution / total) * 100) : 15;
  const dangerPct = history.length ? Math.max(0, 100 - safePct - cautionPct) : 10;

  const r = 36;
  const circ = 2 * Math.PI * r;
  const safeLen = (safePct / 100) * circ;
  const cautionLen = (cautionPct / 100) * circ;
  const dangerLen = (dangerPct / 100) * circ;

  return (
    <div className="space-y-5">
      {/* Donut Summary Card (WebGuard Style) */}
      <div className="bg-[#0A131F] border border-slate-800 rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/60 hover:shadow-[0_0_25px_rgba(16,185,129,0.18)] p-5">
        <h3 className="text-sm font-bold text-white mb-4">Scan Summary</h3>
        <div className="flex items-center justify-between gap-4">
          <svg className="w-24 h-24 -rotate-90 shrink-0" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r={r} fill="none" stroke="#1E293B" strokeWidth="12" />
            <circle
              cx="48"
              cy="48"
              r={r}
              fill="none"
              stroke="#10B981"
              strokeWidth="12"
              strokeDasharray={`${safeLen} ${circ}`}
              strokeDashoffset={0}
            />
            <circle
              cx="48"
              cy="48"
              r={r}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="12"
              strokeDasharray={`${cautionLen} ${circ}`}
              strokeDashoffset={-safeLen}
            />
            <circle
              cx="48"
              cy="48"
              r={r}
              fill="none"
              stroke="#EF4444"
              strokeWidth="12"
              strokeDasharray={`${dangerLen} ${circ}`}
              strokeDashoffset={-(safeLen + cautionLen)}
            />
          </svg>

          <div className="space-y-2 text-xs flex-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Safe
              </span>
              <span className="font-mono font-bold text-white">{safePct}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Suspicious
              </span>
              <span className="font-mono font-bold text-white">{cautionPct}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Dangerous
              </span>
              <span className="font-mono font-bold text-white">{dangerPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Risky Categories Card */}
      <div className="bg-[#0A131F] border border-slate-800 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-3">Top Risky Categories</h3>
        <div className="space-y-2.5 text-xs">
          {[
            { name: "Malicious .APK Installers", badge: "Critical", color: "text-red-400" },
            { name: "Spoofed Bank Domains", badge: "High", color: "text-red-400" },
            { name: "Upfront UPI Fee Traps", badge: "High", color: "text-amber-400" },
            { name: "Harmful PDF Scripts (/JS)", badge: "Critical", color: "text-amber-400" },
          ].map((cat, idx) => (
            <div key={idx} className="flex items-center justify-between py-1.5 border-b border-slate-800/70 last:border-0">
              <span className="text-slate-300">{cat.name}</span>
              <span className={`font-mono font-semibold ${cat.color}`}>{cat.badge}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Detection Engine Active Card (WebGuard Bottom-Left Style) */}
      <div className="bg-gradient-to-br from-emerald-950/60 to-[#0A131F] border border-emerald-500/30 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </div>
          <span className="text-sm font-bold text-white">Detection Engine Active</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Monitoring messages, URLs, PDFs &amp; screenshots locally in real time with zero cloud upload.
        </p>
      </div>
    </div>
  );
}

export function RecentScansTable({ history, onClear }) {
  return (
    <div className="bg-[#0A131F] border border-slate-800 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Recent Scans (Local Device)</h3>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          No scans yet. Run a scan above to populate your live local dashboard.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 font-semibold">Target / Preview</th>
                <th className="pb-2.5 font-semibold">Result</th>
                <th className="pb-2.5 font-semibold">Risk Score</th>
                <th className="pb-2.5 font-semibold hidden sm:table-cell">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {history.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 pr-3 max-w-[220px] truncate text-slate-200 font-medium">
                    {item.preview}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                        item.verdict === "HIGH_RISK"
                          ? "bg-red-500/15 text-red-400 border border-red-500/30"
                          : item.verdict === "CAUTION"
                          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {item.verdict === "HIGH_RISK"
                        ? "Dangerous"
                        : item.verdict === "CAUTION"
                        ? "Suspicious"
                        : "Safe"}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono font-bold text-white">
                    {item.riskScore}/100
                  </td>
                  <td className="py-3 text-slate-400 hidden sm:table-cell">
                    {item.timestamp
                      ? new Date(item.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Just now"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}