{/* 2. Feedback Form + Latest 5 Ratings (Spaced + Square Cards) */}
      <section className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 bg-[#0B1221] border border-slate-800 rounded-2xl p-6 sm:p-8">
        <div className="md:col-span-5 space-y-4 md:pr-8 md:border-r md:border-slate-800/80">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Community Feedback</h3>
            <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
              ★ {avgRating} / 5.0
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Solved your issue? Rate your experience—stored locally on device.
          </p>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)} className="p-1 hover:scale-110 transition">
                  <Star className={`w-5 h-5 ${n <= rating ? "text-amber-400 fill-amber-400" : "text-slate-600"}`} />
                </button>
              ))}
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name / City (Optional)"
              className="w-full rounded-md border border-slate-700 bg-[#050A14] px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how FinShield helped you..."
              className="w-full rounded-md border border-slate-700 bg-[#050A14] px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400 resize-none"
            />
            <button
              type="submit"
              disabled={!comment.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 disabled:opacity-40 transition"
            >
              <Send className="w-3.5 h-3.5" />
              {submitted ? "Rating Saved!" : "Submit Rating"}
            </button>
          </form>
        </div>

        <div className="md:col-span-7 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Latest 5 Community Ratings
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {reviews.map((r, idx) => (
              <div
                key={r.id ?? idx}
                className="p-4 rounded-md bg-[#050A14] border border-slate-800 hover:border-emerald-500/40 transition min-h-[125px] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-white truncate">{r.name}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                      {r.tag}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                    {r.comment}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">Verified Review</span>
                  <span className="font-mono text-xs font-bold text-amber-400">★ {r.rating}/5</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>