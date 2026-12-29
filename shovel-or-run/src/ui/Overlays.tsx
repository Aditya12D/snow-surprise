/**
 * Modal panels drawn above the Pixi canvas: pause, job complete, job failed,
 * the Weird Things journal and the Shovel Shed (upgrades). Any open overlay
 * freezes the simulation (see scene.ts), so these double as the pause menu.
 *
 * JournalPanel and ShopPanel are also reused from the main menu with a
 * custom onClose.
 */
import { useState, type ReactNode } from 'react';
import { DAILY_ID, ITEMS, UPGRADES, itemById } from '../game/content.ts';
import { sfx } from '../game/audio.ts';
import { bragLine, shareRun } from '../game/host.ts';
import { DailyBoardCard, DailyButton } from './Daily.tsx';
import {
    buyUpgrade,
    closeOverlay,
    goMenu,
    openOverlay,
    playJob,
    setOverlay,
    store,
    toggleSound,
    useStore,
    type JobResult,
} from '../state/store.ts';

function tap(): void {
    sfx.unlock();
    sfx.click();
}

type Tone = 'primary' | 'sun' | 'ghost' | 'dark';

const TONES: Record<Tone, string> = {
    primary: 'bg-primary text-white shadow-[0_4px_0_#2a57a3] active:shadow-[0_1px_0_#2a57a3] active:translate-y-[3px]',
    sun: 'bg-sun text-ink shadow-[0_4px_0_#c48628] active:shadow-[0_1px_0_#c48628] active:translate-y-[3px]',
    ghost: 'bg-white text-ink shadow-[0_4px_0_rgba(23,34,59,0.18)] active:shadow-[0_1px_0_rgba(23,34,59,0.18)] active:translate-y-[3px]',
    dark: 'bg-ink text-white shadow-[0_4px_0_#070c18] active:shadow-[0_1px_0_#070c18] active:translate-y-[3px]',
};

function Btn({
    children,
    onClick,
    tone = 'primary',
    size = 'md',
    className = '',
}: {
    children: ReactNode;
    onClick: () => void;
    tone?: Tone;
    size?: 'sm' | 'md';
    className?: string;
}) {
    const pad = size === 'sm' ? 'px-3.5 py-2 text-base' : 'px-4 py-3 text-lg';
    return (
        <button
            type="button"
            className={`pointer-events-auto select-none rounded-2xl font-game font-bold tracking-wide transition-all duration-75 active:scale-[0.98] ${pad} ${TONES[tone]} ${className}`}
            onClick={() => {
                tap();
                onClick();
            }}
        >
            {children}
        </button>
    );
}

function Backdrop({ children }: { children: ReactNode }) {
    return (
        <div className="anim-fade pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-ink/65 px-3 pb-safe-bottom pt-safe-top backdrop-blur-[2px]">
            {children}
        </div>
    );
}

function Card({ children }: { children: ReactNode }) {
    return (
        <div className="overlay-scroll anim-pop max-h-full w-full max-w-[360px] overflow-y-auto overscroll-contain rounded-3xl border-4 border-white bg-[#eef6fd] p-4 text-ink shadow-2xl [touch-action:pan-y]">
            {children}
        </div>
    );
}

function Stars({ n }: { n: number }) {
    return (
        <div className="mt-1.5 flex items-center justify-center gap-1.5 text-4xl leading-none">
            {[0, 1, 2].map((i) =>
                i < n ? (
                    <span key={i} className="anim-star drop-shadow-sm" style={{ animationDelay: `${i * 0.13}s` }}>
                        ⭐
                    </span>
                ) : (
                    <span key={i} className="opacity-25 grayscale">
                        ⭐
                    </span>
                )
            )}
        </div>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <span className="text-inksoft">{label}</span>
            <span className="tabular-nums">{value}</span>
        </div>
    );
}

function ShareRow({ r }: { r: JobResult }) {
    const [state, setState] = useState<'idle' | 'busy' | 'shared' | 'failed'>('idle');
    return (
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-amber-50 p-2 pl-3">
            <p className="min-w-0 flex-1 font-body text-[12px] font-bold leading-snug text-inksoft">“{bragLine(r)}”</p>
            <Btn
                tone="ghost"
                size="sm"
                className="shrink-0"
                onClick={() => {
                    if (state === 'busy') return;
                    setState('busy');
                    void shareRun(r).then((ok) => setState(ok ? 'shared' : 'failed'));
                }}
            >
                {state === 'shared' ? '✓ Link ready' : state === 'failed' ? 'Try again' : '📣 Share'}
            </Btn>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Pause                                                               */
/* ------------------------------------------------------------------ */

function PauseCard() {
    const soundOn = useStore((s) => s.save.soundOn);
    const jobId = useStore((s) => s.jobId);
    const jobName = useStore((s) => s.jobName);
    return (
        <Backdrop>
            <Card>
                <div className="text-center">
                    <div className="text-5xl leading-none">☕</div>
                    <h2 className="mt-1 font-game text-3xl font-bold leading-none">Cocoa break</h2>
                    <p className="mt-1 font-body text-sm font-bold text-inksoft">
                        {jobId === DAILY_ID ? 'Mystery Street' : `Job ${jobId}`} · {jobName}
                    </p>
                </div>
                <div className="mt-4 grid gap-2">
                    <Btn tone="primary" className="w-full" onClick={() => setOverlay('none')}>
                        Keep shovelling
                    </Btn>
                    <div className="grid grid-cols-2 gap-2">
                        <Btn tone="ghost" onClick={() => openOverlay('shop')}>
                            🛠 Upgrades
                        </Btn>
                        <Btn tone="ghost" onClick={() => openOverlay('journal')}>
                            📒 Journal
                        </Btn>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Btn tone="ghost" onClick={() => toggleSound()}>
                            {soundOn ? '🔊 Sound on' : '🔇 Sound off'}
                        </Btn>
                        <Btn tone="ghost" onClick={() => playJob(store.get().jobId)}>
                            ↺ Restart job
                        </Btn>
                    </div>
                    <Btn tone="dark" className="w-full" onClick={() => goMenu()}>
                        Main menu
                    </Btn>
                </div>
            </Card>
        </Backdrop>
    );
}

/* ------------------------------------------------------------------ */
/* Job complete                                                        */
/* ------------------------------------------------------------------ */

function CompleteCard() {
    const r = useStore((s) => s.result);
    if (!r) return null;
    return (
        <Backdrop>
            <Card>
                <div className="text-center">
                    <div className="font-game text-[11px] font-bold tracking-[0.25em] text-amber-600">
                        {r.daily ? 'MYSTERY STREET' : `JOB ${r.jobId} OF ${r.jobCount}`} · COMPLETE
                    </div>
                    <h2 className="mt-0.5 font-game text-[28px] font-bold leading-tight">{r.jobName}</h2>
                    <p className="font-body text-[13px] font-bold text-inksoft">{r.tagline}</p>
                    <Stars n={r.stars} />
                    <p className="mt-0.5 font-body text-[11px] font-extrabold tracking-wide text-inksoft">
                        {r.stars >= 3 ? 'Perfect street! ' : r.stars === 2 ? 'Great job! ' : 'Cleared! '}
                        {r.stars < 3 && `3 stars at ${r.par[2]} tips.`}
                    </p>
                </div>
                <div className="mt-3 space-y-1 rounded-2xl bg-white p-3 font-body text-[15px] font-bold shadow-inner">
                    <Row label="Tips earned" value={`+${r.tips}`} />
                    {r.clearBonus > 0 && <Row label={`Speed bonus (${r.timeLeft}s left)`} value={`+${r.clearBonus}`} />}
                    {r.daily && r.daily.streakBonus > 0 && (
                        <Row label={`🔥 ${r.daily.streak}-day streak bonus`} value={`+${r.daily.streakBonus}`} />
                    )}
                    <div className="flex items-center justify-between border-t-2 border-dashed border-slate-200 pt-1 font-game text-xl font-bold">
                        <span>Total</span>
                        <span className="text-emerald-600">+{r.total + (r.daily?.streakBonus ?? 0)} tips</span>
                    </div>
                    {r.isNewBest && (
                        <div className="pt-0.5 text-center font-game text-[11px] font-bold tracking-[0.18em] text-amber-600">
                            {r.daily ? '★ YOUR BEST TODAY ★' : '★ NEW BEST FOR THIS STREET ★'}
                        </div>
                    )}
                    {r.foundThisRun.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-[13px] text-inksoft">
                            <span>Found:</span>
                            {r.foundThisRun.map((id) => (
                                <span key={id} className="text-xl leading-none" title={itemById(id).name}>
                                    {itemById(id).emoji}
                                </span>
                            ))}
                            {r.foundNew.length > 0 && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-game text-[11px] font-bold text-amber-700">
                                    {r.foundNew.length} NEW
                                </span>
                            )}
                        </div>
                    )}
                </div>
                {r.newUnlocked && r.nextJobName && (
                    <div className="mt-2 rounded-xl bg-amber-100 px-3 py-2 text-center font-body text-sm font-extrabold text-amber-800">
                        🔓 New street unlocked: {r.nextJobName}!
                    </div>
                )}
                {r.daily && <DailyBoardCard />}
                <ShareRow r={r} />
                <div className="mt-3 grid gap-2">
                    {r.daily ? (
                        <Btn tone="sun" className="w-full" onClick={() => playJob(store.get().save.currentJob)}>
                            🪏 Back to work
                        </Btn>
                    ) : r.nextJobId ? (
                        <Btn
                            tone="sun"
                            className="w-full"
                            onClick={() => playJob(r.nextJobId as number)}
                        >
                            <span className="block text-[10px] font-bold tracking-[0.22em] opacity-70">NEXT JOB</span>
                            <span className="block text-xl leading-tight">{r.nextJobName ?? 'Next street'}</span>
                        </Btn>
                    ) : (
                        <Btn tone="sun" className="w-full" onClick={() => goMenu()}>
                            🏆 Every street is sparkling clean!
                        </Btn>
                    )}
                    {!r.daily && <DailyButton from="complete" />}
                    <div className="grid grid-cols-2 gap-2">
                        <Btn tone="ghost" onClick={() => playJob(r.jobId)}>
                            ↺ Replay
                        </Btn>
                        <Btn tone="ghost" onClick={() => openOverlay('shop')}>
                            🛠 Upgrades
                        </Btn>
                    </div>
                    {(r.daily || r.nextJobId !== null) && (
                        <Btn tone="dark" className="w-full" onClick={() => goMenu()}>
                            All streets
                        </Btn>
                    )}
                </div>
            </Card>
        </Backdrop>
    );
}

/* ------------------------------------------------------------------ */
/* Job failed                                                          */
/* ------------------------------------------------------------------ */

function FailedCard() {
    const r = useStore((s) => s.result);
    if (!r) return null;
    const timeUp = r.reason === 'time';
    return (
        <Backdrop>
            <Card>
                <div className="text-center">
                    <div className="text-5xl leading-none">{timeUp ? '⏰' : r.lastHit === 'house' ? '🏠' : '🥶'}</div>
                    <h2 className="mt-1 font-game text-3xl font-bold leading-none">{timeUp ? "Time's up!" : r.lastHit === 'house' ? 'The house won!' : 'Snowed in!'}</h2>
                    <p className="mt-1.5 font-body text-sm font-bold leading-snug text-inksoft">
                        {timeUp
                            ? 'The street beat the clock this time. Chain combos and grab the weird things for extra tips!'
                            : r.lastHit === 'house'
                              ? 'Flattened by real estate. It hops slowly: circle around, face it, and BONK three times!'
                              : 'Too many tumbles in one shift. Warm up with some cocoa and try again!'}
                    </p>
                </div>
                <div className="mt-3 rounded-2xl bg-white p-3 text-center shadow-inner">
                    <div className="font-body text-[11px] font-extrabold uppercase tracking-[0.18em] text-inksoft">
                        Tips kept anyway
                    </div>
                    <div className="font-game text-4xl font-bold leading-tight text-emerald-600">+{r.total}</div>
                    {r.foundThisRun.length > 0 && (
                        <div className="mt-1 flex justify-center gap-1.5">
                            {r.foundThisRun.map((id) => (
                                <span key={id} className="text-2xl leading-none" title={itemById(id).name}>
                                    {itemById(id).emoji}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
                <ShareRow r={r} />
                <div className="mt-3 grid gap-2">
                    <Btn tone="sun" className="w-full" onClick={() => playJob(r.jobId)}>
                        ↺ Try again
                    </Btn>
                    <div className="grid grid-cols-2 gap-2">
                        <Btn tone="ghost" onClick={() => openOverlay('shop')}>
                            🛠 Upgrades
                        </Btn>
                        <Btn tone="dark" onClick={() => goMenu()}>
                            Main menu
                        </Btn>
                    </div>
                </div>
            </Card>
        </Backdrop>
    );
}

/* ------------------------------------------------------------------ */
/* Weird Things journal                                                */
/* ------------------------------------------------------------------ */

export function JournalPanel({ onClose = closeOverlay }: { onClose?: () => void }) {
    const found = useStore((s) => s.save.found);
    return (
        <Backdrop>
            <Card>
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <div className="font-game text-[11px] font-bold tracking-[0.25em] text-amber-600">
                            WEIRD THINGS JOURNAL
                        </div>
                        <h2 className="font-game text-2xl font-bold leading-tight">
                            {found.length} of {ITEMS.length} dug up
                        </h2>
                    </div>
                    <Btn tone="ghost" size="sm" onClick={onClose}>
                        ✕
                    </Btn>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                    {ITEMS.map((it) => {
                        const got = found.includes(it.id);
                        return (
                            <div
                                key={it.id}
                                className={`rounded-2xl p-2.5 ${got ? 'bg-white shadow-sm' : 'bg-slate-200/70'}`}
                            >
                                <div className="flex items-center gap-2">
                                    <div
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-2xl ${
                                            got ? 'bg-amber-100' : 'bg-slate-300 font-game font-bold text-slate-500'
                                        }`}
                                    >
                                        {got ? it.emoji : '?'}
                                    </div>
                                    <div
                                        className={`min-w-0 truncate font-game text-[15px] font-bold leading-tight ${
                                            got ? 'text-ink' : 'text-slate-500'
                                        }`}
                                    >
                                        {got ? it.name : '???'}
                                    </div>
                                </div>
                                <p
                                    className={`mt-1.5 font-body text-[12px] font-semibold leading-snug ${
                                        got ? 'text-inksoft' : 'italic text-slate-400'
                                    }`}
                                >
                                    {got ? it.blurb : 'Still buried somewhere on the street.'}
                                </p>
                            </div>
                        );
                    })}
                </div>
                <p className="mt-3 text-center font-body text-xs font-bold text-inksoft">
                    Every street hides at least two. Dig deep!
                </p>
            </Card>
        </Backdrop>
    );
}

/* ------------------------------------------------------------------ */
/* Shovel Shed (upgrades)                                              */
/* ------------------------------------------------------------------ */

export function ShopPanel({ onClose = closeOverlay }: { onClose?: () => void }) {
    const save = useStore((s) => s.save);
    return (
        <Backdrop>
            <Card>
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <div className="font-game text-[11px] font-bold tracking-[0.25em] text-amber-600">
                            SHOVEL SHED
                        </div>
                        <h2 className="font-game text-2xl font-bold leading-tight">Upgrades</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="rounded-full bg-amber-100 px-3 py-1.5 font-game text-base font-bold text-amber-800">
                            💰 {save.wallet}
                        </div>
                        <Btn tone="ghost" size="sm" onClick={onClose}>
                            ✕
                        </Btn>
                    </div>
                </div>
                <div className="mt-3 grid gap-2">
                    {UPGRADES.map((u) => {
                        const lv = save.upgrades[u.id] ?? 0;
                        const maxed = lv >= u.costs.length;
                        const cost = maxed ? 0 : u.costs[lv];
                        const can = !maxed && save.wallet >= cost;
                        return (
                            <div key={u.id} className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 shadow-sm">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-2xl">
                                    {u.icon}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-game text-[16px] font-bold leading-none">{u.name}</span>
                                        <span className="flex gap-0.5">
                                            {u.costs.map((_, i) => (
                                                <span
                                                    key={i}
                                                    className={`h-1.5 w-3 rounded-full ${
                                                        i < lv ? 'bg-emerald-400' : 'bg-slate-200'
                                                    }`}
                                                />
                                            ))}
                                        </span>
                                    </div>
                                    <div className="mt-1 font-body text-[12px] font-extrabold leading-tight text-inksoft">
                                        {u.effect}
                                    </div>
                                    <div className="font-body text-[11px] font-semibold leading-tight text-slate-400">
                                        {u.blurb}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={!can}
                                    onClick={() => {
                                        if (buyUpgrade(u.id)) tap();
                                    }}
                                    className={`pointer-events-auto shrink-0 rounded-xl px-3 py-2 font-game text-sm font-bold transition-transform active:scale-95 ${
                                        maxed
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : can
                                              ? 'bg-sun text-ink shadow-[0_3px_0_#c48628]'
                                              : 'bg-slate-200 text-slate-400'
                                    }`}
                                >
                                    {maxed ? 'MAX' : `💰 ${cost}`}
                                </button>
                            </div>
                        );
                    })}
                </div>
                <p className="mt-3 text-center font-body text-xs font-bold text-inksoft">
                    Upgrades are permanent — buy them with the tips you earn on the job.
                </p>
            </Card>
        </Backdrop>
    );
}

/* ------------------------------------------------------------------ */
/* Overlay router (used inside the HUD)                                */
/* ------------------------------------------------------------------ */

export default function GameOverlays() {
    const overlay = useStore((s) => s.overlay);
    if (overlay === 'none') return null;
    return (
        <>
            {overlay === 'paused' && <PauseCard />}
            {overlay === 'complete' && <CompleteCard />}
            {overlay === 'failed' && <FailedCard />}
            {overlay === 'journal' && <JournalPanel />}
            {overlay === 'shop' && <ShopPanel />}
        </>
    );
}
