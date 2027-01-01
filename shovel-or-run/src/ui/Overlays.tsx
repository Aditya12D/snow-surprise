/**
 * Modal panels above the Pixi canvas: pause, result, journal and upgrades. Any
 * open overlay freezes the simulation (see scene.ts).
 *
 * House style: one heading, icons over labels, no explaining.
 */
import { useState, type ReactNode } from 'react';
import { ITEMS, UPGRADES, itemById } from '../game/content.ts';
import { canBuild } from '../game/town.ts';
import { sfx } from '../game/audio.ts';
import { shareRun } from '../game/host.ts';
import { DailyBoardCard, DailyButton } from './Daily.tsx';
import Icon from './Icon.tsx';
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

export function tap(): void {
    sfx.unlock();
    sfx.click();
}

export function MainButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
    return (
        <button
            type="button"
            className="btn w-full bg-sun px-4 py-3 text-2xl text-ink"
            onClick={() => {
                tap();
                onClick();
            }}
        >
            {children}
        </button>
    );
}

export function IconButton({ icon, label, onClick, hot = false }: { icon: string; label: string; onClick: () => void; hot?: boolean }) {
    return (
        <button
            type="button"
            aria-label={label}
            className={`btn flex flex-1 items-center justify-center py-2.5 ${hot ? 'bg-sun' : 'bg-white'}`}
            onClick={() => {
                tap();
                onClick();
            }}
        >
            <Icon name={icon} className="h-7 w-7" />
        </button>
    );
}

function Panel({ children }: { children: ReactNode }) {
    return (
        <div className="anim-fade pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-ink/60 px-4 pb-safe-bottom pt-safe-top">
            <div className="overlay-scroll anim-pop max-h-full w-full max-w-[340px] overflow-y-auto overscroll-contain rounded-3xl border-4 border-ink bg-[#f4f9fd] p-4 font-game font-bold text-ink [touch-action:pan-y]">
                {children}
            </div>
        </div>
    );
}

export function Coins({ n, big = false }: { n: number; big?: boolean }) {
    return (
        <span className={`inline-flex items-center gap-1.5 leading-none tabular-nums ${big ? 'text-4xl' : 'text-lg'}`}>
            <Icon name="coin" className={big ? 'h-9 w-9' : 'h-6 w-6'} />
            {n}
        </span>
    );
}

export function StarRow({ n, size }: { n: number; size: string }) {
    return (
        <span className="inline-flex" role="img" aria-label={`${n} of 3 stars`}>
            {[0, 1, 2].map((i) => (
                <Icon key={i} name={i < n ? 'star' : 'starOff'} className={size} />
            ))}
        </span>
    );
}

function Finds({ r }: { r: JobResult }) {
    if (r.foundThisRun.length === 0) return null;
    return (
        <div className="mt-4 flex justify-center gap-2">
            {r.foundThisRun.map((id) => (
                <span key={id} role="img" aria-label={itemById(id).name} className={`rounded-xl p-1 ${r.foundNew.includes(id) ? 'bg-sun' : ''}`}>
                    <Icon name={id} className="h-9 w-9" />
                </span>
            ))}
        </div>
    );
}

function ResultButtons({ r, town = true }: { r: JobResult; town?: boolean }) {
    const [busy, setBusy] = useState(false);
    const build = useStore((s) => canBuild(s.save));
    return (
        <div className="flex gap-2">
            {r.success && <IconButton icon="retry" label="Replay" onClick={() => playJob(r.jobId)} />}
            <IconButton icon="scoop" label="Upgrades" onClick={() => openOverlay('shop')} />
            <IconButton
                icon="share"
                label="Share"
                onClick={() => {
                    if (busy) return;
                    setBusy(true);
                    void shareRun(r).finally(() => setBusy(false));
                }}
            />
            {town && <IconButton icon="town" label="Town" hot={build} onClick={() => goMenu()} />}
        </div>
    );
}

function PauseCard() {
    const soundOn = useStore((s) => s.save.soundOn);
    return (
        <Panel>
            <h2 className="mb-4 text-center text-3xl leading-none">Paused</h2>
            <MainButton onClick={() => setOverlay('none')}>Resume</MainButton>
            <div className="mt-3 flex gap-2">
                <IconButton icon="retry" label="Restart" onClick={() => playJob(store.get().jobId)} />
                <IconButton icon="scoop" label="Upgrades" onClick={() => openOverlay('shop')} />
                <IconButton icon="book" label="Journal" onClick={() => openOverlay('journal')} />
                <IconButton icon={soundOn ? 'sound' : 'mute'} label="Sound" onClick={() => toggleSound()} />
                <IconButton icon="town" label="Town" onClick={() => goMenu()} />
            </div>
        </Panel>
    );
}

function CompleteCard() {
    const r = useStore((s) => s.result);
    // First pay packet: straight to town to spend it.
    const firstBuild = useStore((s) => s.save.jobsDone <= 1 && s.save.houses.every((a) => a.every((h) => h.level === 0)));
    if (!r) return null;
    const goal = r.stars < 3 ? r.par[r.stars] : null;
    return (
        <Panel>
            <div className="text-center">
                <h2 className="text-[26px] leading-tight">{r.jobName}</h2>
                <div className="mt-2 flex justify-center">
                    {[0, 1, 2].map((i) => (
                        <span key={i} className={i < r.stars ? 'anim-star' : ''} style={{ animationDelay: `${i * 0.13}s` }}>
                            <Icon name={i < r.stars ? 'star' : 'starOff'} className={i === 1 ? 'h-20 w-20' : 'mt-3 h-16 w-16'} />
                        </span>
                    ))}
                </div>
                <div className="mt-3">
                    <Coins big n={r.coins} />
                </div>
                {goal !== null && (
                    <div className="mt-1.5 flex items-center justify-center gap-1 text-base text-inksoft tabular-nums">
                        <Icon name="star" className="h-5 w-5" /> {r.total}/{goal}
                    </div>
                )}
            </div>
            <Finds r={r} />
            {r.daily && <DailyBoardCard />}
            <div className="mt-5 grid gap-3">
                {r.daily ? (
                    <MainButton onClick={() => playJob(store.get().save.currentJob)}>Continue</MainButton>
                ) : r.nextJobId && !firstBuild ? (
                    <MainButton onClick={() => playJob(r.nextJobId as number)}>Next</MainButton>
                ) : (
                    <MainButton onClick={() => goMenu()}>Town</MainButton>
                )}
                {!r.daily && !firstBuild && <DailyButton from="complete" />}
                <ResultButtons r={r} town={!!r.daily || (r.nextJobId !== null && !firstBuild)} />
            </div>
        </Panel>
    );
}

function FailedCard() {
    const r = useStore((s) => s.result);
    if (!r) return null;
    const [icon, title] = r.reason === 'time' ? ['clock', "Time's up"] : r.lastHit === 'house' ? ['house', 'Flattened'] : ['heartOff', 'Out of hearts'];
    return (
        <Panel>
            <div className="text-center">
                <Icon name={icon} className="h-20 w-20" />
                <h2 className="mb-3 mt-1 text-3xl leading-none">{title}</h2>
                <Coins big n={r.coins} />
            </div>
            <Finds r={r} />
            <div className="mt-5 grid gap-3">
                <MainButton onClick={() => playJob(r.jobId)}>Try again</MainButton>
                <ResultButtons r={r} />
            </div>
        </Panel>
    );
}

function PanelHead({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
    return (
        <div className="mb-4 flex items-center gap-3">
            <h2 className="flex-1 text-[26px] leading-none">{title}</h2>
            {children}
            <button
                type="button"
                aria-label="Close"
                className="p-1 active:scale-90"
                onClick={() => {
                    tap();
                    onClose();
                }}
            >
                <Icon name="close" className="h-7 w-7" />
            </button>
        </div>
    );
}

export function JournalPanel({ onClose = closeOverlay }: { onClose?: () => void }) {
    const found = useStore((s) => s.save.found);
    const [sel, setSel] = useState(found[found.length - 1] ?? '');
    const it = sel ? itemById(sel) : null;
    return (
        <Panel>
            <PanelHead title="Journal" onClose={onClose}>
                <span className="text-lg text-inksoft tabular-nums">
                    {found.length}/{ITEMS.length}
                </span>
            </PanelHead>
            <div className="grid grid-cols-4 gap-2">
                {ITEMS.map((i) =>
                    found.includes(i.id) ? (
                        <button
                            key={i.id}
                            type="button"
                            aria-label={i.name}
                            className={`flex aspect-square items-center justify-center rounded-2xl ${sel === i.id ? 'bg-sun' : 'bg-[#dbe9f5]'}`}
                            onClick={() => {
                                tap();
                                setSel(i.id);
                            }}
                        >
                            <Icon name={i.id} className="h-12 w-12" />
                        </button>
                    ) : (
                        <div key={i.id} className="flex aspect-square items-center justify-center rounded-2xl bg-[#dbe9f5] text-2xl text-[#a9bbd1]">
                            ?
                        </div>
                    )
                )}
            </div>
            {it && (
                <div className="mt-4 text-center">
                    <div className="text-xl leading-tight">{it.name}</div>
                    <div className="font-body text-[15px] text-inksoft">{it.blurb}</div>
                </div>
            )}
        </Panel>
    );
}

export function ShopPanel({ onClose = closeOverlay }: { onClose?: () => void }) {
    const save = useStore((s) => s.save);
    return (
        <Panel>
            <PanelHead title="Upgrades" onClose={onClose}>
                <Coins n={save.wallet} />
            </PanelHead>
            <div className="grid gap-4">
                {UPGRADES.map((u) => {
                    const lv = save.upgrades[u.id] ?? 0;
                    const maxed = lv >= u.costs.length;
                    const can = !maxed && save.wallet >= u.costs[lv];
                    return (
                        <div key={u.id} className="flex items-center gap-3">
                            <Icon name={u.id} className="h-12 w-12" />
                            <div className="min-w-0 flex-1">
                                <div className="text-[17px] leading-tight">{u.name}</div>
                                <div className="mt-1.5 flex gap-1" role="img" aria-label={`Level ${lv} of ${u.costs.length}`}>
                                    {u.costs.map((_, i) => (
                                        <span key={i} className={`h-2.5 w-5 rounded-full border-2 border-ink ${i < lv ? 'bg-sun' : 'bg-white'}`} />
                                    ))}
                                </div>
                            </div>
                            {maxed ? (
                                <span className="px-3 text-lg">Max</span>
                            ) : (
                                <button
                                    type="button"
                                    disabled={!can}
                                    aria-label={`Buy ${u.name}`}
                                    className={`px-2.5 py-2 ${can ? 'btn bg-sun' : 'opacity-45'}`}
                                    onClick={() => {
                                        if (buyUpgrade(u.id)) tap();
                                    }}
                                >
                                    <Coins n={u.costs[lv]} />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </Panel>
    );
}

export default function GameOverlays() {
    const overlay = useStore((s) => s.overlay);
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
