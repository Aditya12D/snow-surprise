/**
 * In-game HUD: a React overlay above the Pixi canvas.
 *
 * Pattern to keep: the overlay itself is pointer-events-none so taps fall
 * through to the canvas; each interactive control opts back in with
 * pointer-events-auto. `pt-safe-top` / `pb-safe-bottom` (see app.css) pad
 * below the RUN host header and above the home indicator.
 */
import { useEffect, useState } from 'react';
import { DAILY_ID, ITEMS } from '../game/content.ts';
import { sfx } from '../game/audio.ts';
import { dismissNewItem, setOverlay, store, useStore } from '../state/store.ts';
import GameOverlays from './Overlays.tsx';

function fmtTime(sec: number): string {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function Hud() {
    const jobId = useStore((s) => s.jobId);
    const jobName = useStore((s) => s.jobName);
    const cleared = useStore((s) => s.drivewaysCleared);
    const total = useStore((s) => s.drivewaysTotal);
    const timeLeft = useStore((s) => s.timeLeft);
    const combo = useStore((s) => s.combo);
    const hearts = useStore((s) => s.hearts);
    const maxHearts = useStore((s) => s.maxHearts);
    const tips = useStore((s) => s.tips);
    const foundThisRun = useStore((s) => s.foundThisRun);
    const foundTotal = useStore((s) => s.save.found.length);
    const overlay = useStore((s) => s.overlay);
    const paused = useStore((s) => s.paused);
    const runSeq = useStore((s) => s.runSeq);
    const toast = useStore((s) => s.toast);
    const newItem = useStore((s) => s.newItem);
    const hint = useStore((s) => s.hint);

    const [hintOn, setHintOn] = useState(true);

    // Fresh hint at the start of every run, fading out after a few seconds.
    useEffect(() => {
        setHintOn(true);
        const t = setTimeout(() => setHintOn(false), 9000);
        return () => clearTimeout(t);
    }, [runSeq]);

    // Toasts auto-dismiss (but never dismiss a newer toast).
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => {
            if (store.get().toast?.id === toast.id) store.patch({ toast: null });
        }, 1900);
        return () => clearTimeout(t);
    }, [toast]);

    // The "new weird thing" card auto-dismisses too.
    useEffect(() => {
        if (!newItem) return;
        const t = setTimeout(() => dismissNewItem(), 3600);
        return () => clearTimeout(t);
    }, [newItem]);

    const pct = total > 0 ? Math.min(100, (cleared / total) * 100) : 0;
    const playing = overlay === 'none';
    const urgent = timeLeft <= 10 && playing;

    return (
        <div className="pointer-events-none absolute inset-0 z-20 select-none font-body text-white">
            {/* ---------------- top HUD ---------------- */}
            <div className="flex items-start justify-between gap-2 px-3 pt-safe-top">
                <div className="min-w-0 rounded-2xl border border-white/10 bg-ink/85 px-3 py-2 shadow-lg backdrop-blur-sm">
                    <div className="truncate font-game text-[10px] font-bold tracking-[0.18em] text-sun">
                        {jobId === DAILY_ID ? '🎁 DAILY' : `JOB ${jobId}`} · {jobName.toUpperCase()}
                    </div>
                    <div className="mt-0.5 text-[15px] font-extrabold leading-tight">
                        Clear driveways <span className="text-mint">{cleared} / {total}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full min-w-[128px] overflow-hidden rounded-full bg-white/15">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-mint to-sun transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <div className="flex items-center gap-1.5">
                        <div
                            className={`rounded-xl px-2.5 py-1.5 font-game text-base font-bold tabular-nums shadow-lg ${
                                urgent ? 'animate-pulse bg-rose-500 text-white' : 'bg-ink/85 text-white'
                            }`}
                        >
                            ⏱ {fmtTime(timeLeft)}
                        </div>
                        <button
                            type="button"
                            aria-label="Pause"
                            className="pointer-events-auto rounded-xl bg-ink/85 px-2.5 py-1.5 font-game text-base font-bold leading-none shadow-lg transition-transform active:scale-90"
                            onClick={() => {
                                sfx.unlock();
                                sfx.click();
                                setOverlay('paused');
                            }}
                        >
                            ⏸
                        </button>
                    </div>
                    <div className="flex items-center gap-0.5 text-[17px] leading-none drop-shadow-[0_1px_2px_rgba(23,34,59,0.6)]">
                        {Array.from({ length: maxHearts }).map((_, i) => (
                            <span key={i} className={i < hearts ? '' : 'opacity-40 grayscale'}>
                                {i < hearts ? '❤️' : '🤍'}
                            </span>
                        ))}
                    </div>
                    {combo >= 2 && playing && (
                        <div className="-rotate-2 rounded-full bg-sun px-2.5 py-1 font-game text-[12px] font-bold text-ink shadow-md">
                            🔥 x{combo} CLEAN!
                        </div>
                    )}
                </div>
            </div>

            {/* ---------------- toast (discrete events) ---------------- */}
            {toast && (
                <div key={toast.id} className="absolute left-1/2 top-[11.5%] w-[86%] max-w-[340px] -translate-x-1/2">
                    <div
                        className={`anim-toast flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2 shadow-xl ${
                            toast.kind === 'warn'
                                ? 'border-rose-300 bg-[#fff1f1] text-[#7a1f2b]'
                                : toast.kind === 'bonk' || toast.kind === 'combo'
                                  ? 'border-amber-300 bg-[#fff8e6] text-ink'
                                  : 'border-white bg-ink/90 text-white'
                        }`}
                    >
                        <span className="text-2xl leading-none">{toast.emoji}</span>
                        <div className="min-w-0">
                            <div className="font-game text-[15px] font-bold leading-tight">{toast.text}</div>
                            {toast.sub && <div className="text-[12px] font-bold leading-snug opacity-80">{toast.sub}</div>}
                        </div>
                    </div>
                </div>
            )}

            {/* ---------------- new journal entry card ---------------- */}
            {newItem && (
                // pointer-events stay off: a drag that starts here must still steer
                <div className="absolute bottom-[15%] left-1/2 w-[86%] max-w-[330px] -translate-x-1/2">
                    <div className="anim-pop flex items-center gap-3 rounded-3xl border-4 border-sun bg-white px-3.5 py-3 text-ink shadow-2xl">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-4xl">
                            {newItem.emoji}
                        </div>
                        <div className="min-w-0">
                            <div className="font-game text-[10px] font-bold tracking-[0.2em] text-amber-600">
                                NEW WEIRD THING!
                            </div>
                            <div className="font-game text-lg font-bold leading-tight">{newItem.name}</div>
                            <div className="text-[12px] font-bold leading-snug text-inksoft">{newItem.blurb}</div>
                        </div>
                    </div>
                </div>
            )}

            {/* ---------------- bottom HUD ---------------- */}
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 px-3 pb-safe-bottom">
                {hintOn && playing && (
                    <div className="anim-fade mx-auto max-w-[330px] rounded-2xl bg-ink/85 px-3 py-1.5 text-center text-[12.5px] font-bold leading-snug shadow-lg">
                        {hint}
                    </div>
                )}
                <div className="flex w-full items-center justify-between">
                    <div className="flex items-center gap-1.5">
                        <div className="rounded-full bg-ink/85 px-2.5 py-1.5 font-game text-[12px] font-bold shadow-lg">
                            📒 {foundTotal}/{ITEMS.length}
                        </div>
                        {foundThisRun > 0 && (
                            <div className="rounded-full bg-ink/85 px-2.5 py-1.5 font-game text-[12px] font-bold text-amber-200 shadow-lg">
                                🔎 {foundThisRun} found
                            </div>
                        )}
                    </div>
                    <div className="rounded-full bg-ink/85 px-2.5 py-1.5 font-game text-[13px] font-bold text-amber-200 shadow-lg">
                        💰 {tips} tips
                    </div>
                </div>
            </div>

            {/* host lifecycle pause veil */}
            {paused && (
                <div className="absolute inset-0 flex items-center justify-center bg-ink/70">
                    <p className="font-game text-2xl font-bold">Paused</p>
                </div>
            )}

            <GameOverlays />
        </div>
    );
}
