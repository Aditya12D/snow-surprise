/**
 * Main menu (the hub, reached from pause / job complete / job failed — never
 * shown on boot). Shows the current street, every street's stars, the wallet
 * and entries into the journal and the upgrade shop.
 */
import { useState } from 'react';
import { ITEMS, JOBS, getJob } from '../game/content.ts';
import { sfx } from '../game/audio.ts';
import { playJob, toggleSound, useStore } from '../state/store.ts';
import { DailyButton } from './Daily.tsx';
import { JournalPanel, ShopPanel } from './Overlays.tsx';

export default function MainMenu() {
    const save = useStore((s) => s.save);
    const [panel, setPanel] = useState<'none' | 'shop' | 'journal'>('none');

    const cur = Math.max(1, Math.min(JOBS.length, save.currentJob));
    const job = getJob(cur);
    const curStars = save.stars[String(cur)] ?? 0;
    const totalStars = JOBS.reduce((n, j) => n + (save.stars[String(j.id)] ?? 0), 0);

    const tap = () => {
        sfx.unlock();
        sfx.click();
    };

    return (
        <div className="relative h-full overflow-hidden font-body text-ink">
            {/* snowy backdrop */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#eaf4fc] via-[#d6e8f7] to-[#b9d4ed]" />
            <div className="absolute -left-16 top-28 h-56 w-56 rounded-full bg-white/60 blur-2xl" />
            <div className="absolute -right-12 top-1/2 h-64 w-64 rounded-full bg-white/45 blur-2xl" />
            <div className="absolute inset-x-0 bottom-0 h-48 rounded-t-[50%] bg-white/80" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/80 to-transparent" />

            <div className="relative z-10 flex h-full flex-col px-5 pb-safe-bottom pt-safe-top">
                {/* top bar */}
                <div className="flex items-center justify-between">
                    <div className="rounded-full bg-white/85 px-3.5 py-1.5 font-game text-sm font-bold shadow-sm">
                        💰 {save.wallet} tips
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="rounded-full bg-white/85 px-3 py-1.5 font-game text-sm font-bold shadow-sm">
                            ⭐ {totalStars}/{JOBS.length * 3}
                        </div>
                        <button
                            type="button"
                            aria-label="Toggle sound"
                            className="rounded-full bg-white/85 px-3 py-1.5 font-game text-sm font-bold shadow-sm active:scale-95"
                            onClick={() => toggleSound()}
                        >
                            {save.soundOn ? '🔊' : '🔇'}
                        </button>
                    </div>
                </div>

                {/* title */}
                <div className="mt-4 text-center">
                    <div className="anim-bob mx-auto mb-1.5 flex h-[76px] w-[76px] items-center justify-center rounded-[22px] bg-white text-5xl shadow-[0_6px_0_rgba(23,34,59,0.12)]">
                        🪏
                    </div>
                    <h1 className="font-game text-[42px] font-bold leading-[0.95] tracking-tight drop-shadow-[0_3px_0_rgba(255,255,255,0.9)]">
                        Shovel <span className="text-primary">or</span> Run!
                    </h1>
                    <p className="mx-auto mt-2 max-w-[290px] text-[14px] font-extrabold leading-snug text-inksoft">
                        A cozy snow-clearing job… where the snow fights back.
                    </p>
                </div>

                {/* how it plays — fills the middle of the menu with the pitch */}
                <div className="flex min-h-0 flex-1 flex-col justify-center py-3">
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { icon: '🪏', title: 'Shovel', text: 'Walk and the shovel clears snow in front of you.' },
                            { icon: '🔥', title: 'Combo', text: 'Chain cleans back-to-back for up to 5× tips.' },
                            { icon: '😳', title: 'Surprise', text: 'Some piles bite. So do some houses. Bonk or run!' },
                        ].map((c) => (
                            <div
                                key={c.title}
                                className="rounded-2xl border-2 border-white/80 bg-white/65 px-2 py-2.5 text-center shadow-sm backdrop-blur-sm"
                            >
                                <div className="text-[28px] leading-none">{c.icon}</div>
                                <div className="mt-1 font-game text-[16px] font-bold leading-none">{c.title}</div>
                                <div className="mt-1 text-[11px] font-bold leading-[1.22] text-inksoft">{c.text}</div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="mb-3">
                    <DailyButton from="menu" />
                </div>

                {/* current job card */}
                <div className="rounded-3xl border-2 border-white bg-white/80 p-3.5 shadow-xl backdrop-blur-sm">
                    <div className="flex items-center justify-between">
                        <div className="font-game text-[11px] font-bold tracking-[0.22em] text-amber-600">
                            JOB {cur} OF {JOBS.length}
                        </div>
                        <div className="text-sm leading-none tracking-tight">
                            {[0, 1, 2].map((i) => (
                                <span key={i} className={i < curStars ? '' : 'opacity-25 grayscale'}>
                                    ⭐
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="mt-0.5 font-game text-[26px] font-bold leading-tight">{job.name}</div>
                    <div className="text-[13px] font-bold leading-snug text-inksoft">{job.tagline}</div>
                    <button
                        type="button"
                        className="mt-3 w-full select-none rounded-2xl bg-sun px-4 py-3 font-game text-xl font-bold tracking-wide text-ink shadow-[0_5px_0_#c48628] transition-all duration-75 active:translate-y-[3px] active:scale-[0.99] active:shadow-[0_2px_0_#c48628]"
                        onClick={() => {
                            tap();
                            playJob(cur);
                        }}
                    >
                        🪏 Start shovelling
                    </button>
                </div>

                {/* streets strip */}
                <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between px-1">
                        <span className="font-game text-[11px] font-bold tracking-[0.2em] text-inksoft">STREETS</span>
                        <span className="text-[11px] font-bold text-inksoft/80">
                            {save.unlocked}/{JOBS.length} unlocked
                        </span>
                    </div>
                    <div className="overlay-scroll flex gap-2 overflow-x-auto pb-1.5 [touch-action:pan-x]">
                        {JOBS.map((j) => {
                            const unlocked = j.id <= save.unlocked;
                            const stars = save.stars[String(j.id)] ?? 0;
                            const active = j.id === cur;
                            return (
                                <button
                                    key={j.id}
                                    type="button"
                                    disabled={!unlocked}
                                    onClick={() => {
                                        tap();
                                        playJob(j.id);
                                    }}
                                    className={`flex w-[82px] shrink-0 flex-col items-center rounded-2xl px-1.5 pb-2 pt-1.5 font-game shadow-sm transition-transform active:scale-95 ${
                                        active
                                            ? 'bg-primary text-white ring-2 ring-white'
                                            : unlocked
                                              ? 'pointer-events-auto bg-white/90 text-ink'
                                              : 'bg-white/40 text-ink/40'
                                    }`}
                                >
                                    <span className="text-[15px] font-bold leading-none">
                                        {!unlocked ? '🔒' : stars > 0 ? '⭐'.repeat(stars) : '🪏'}
                                    </span>
                                    <span className="mt-1 line-clamp-2 h-[26px] text-center text-[10.5px] font-bold leading-[1.2]">
                                        {j.name}
                                    </span>
                                    <span className="text-[9px] font-bold tracking-[0.14em] opacity-70">JOB {j.id}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* secondary actions */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        className="select-none rounded-2xl bg-white px-3 py-3 font-game text-[16px] font-bold text-ink shadow-[0_4px_0_rgba(23,34,59,0.16)] transition-all duration-75 active:translate-y-[3px] active:scale-[0.98] active:shadow-[0_1px_0_rgba(23,34,59,0.16)]"
                        onClick={() => {
                            tap();
                            setPanel('shop');
                        }}
                    >
                        🛠 Upgrades
                    </button>
                    <button
                        type="button"
                        className="select-none rounded-2xl bg-white px-3 py-3 font-game text-[16px] font-bold text-ink shadow-[0_4px_0_rgba(23,34,59,0.16)] transition-all duration-75 active:translate-y-[3px] active:scale-[0.98] active:shadow-[0_1px_0_rgba(23,34,59,0.16)]"
                        onClick={() => {
                            tap();
                            setPanel('journal');
                        }}
                    >
                        📒 {save.found.length}/{ITEMS.length}
                    </button>
                </div>

                <p className="mt-3 text-center text-[11px] font-bold leading-snug text-inksoft/80">
                    Drag to walk · your shovel clears snow in front of you · WASD / arrows on desktop
                </p>
            </div>

            {panel === 'shop' && <ShopPanel onClose={() => setPanel('none')} />}
            {panel === 'journal' && <JournalPanel onClose={() => setPanel('none')} />}
        </div>
    );
}
