/**
 * The town: what all the shovelling is for. Reached from pause and result
 * cards, never shown on boot. Tap a house to improve it, pick a street to
 * shovel, or look ahead at the next area.
 */
import { useEffect, useRef, useState } from 'react';
import { JOBS, getJob } from '../game/content.ts';
import { PAINT, houseSvg } from '../game/houses.ts';
import { AREAS, MAX_LEVEL, areaOfJob, areaOpen, houseCost, houseLevels, townPoints } from '../game/town.ts';
import { sfx } from '../game/audio.ts';
import { buzz } from '../game/host.ts';
import { buyHouse, paintHouse, playJob, store, toggleSound, useStore } from '../state/store.ts';
import { DailyButton } from './Daily.tsx';
import Icon from './Icon.tsx';
import { Coins, JournalPanel, MainButton, ShopPanel, StarRow, tap } from './Overlays.tsx';
import Town, { LOOKS } from './Town.tsx';

function RoundButton({ icon, label, onClick, flip = false, className = '' }: { icon: string; label: string; onClick: () => void; flip?: boolean; className?: string }) {
    return (
        <button
            type="button"
            aria-label={label}
            className={`flex h-11 w-11 items-center justify-center active:scale-90 ${className}`}
            onClick={() => {
                tap();
                onClick();
            }}
        >
            <Icon name={icon} className={`h-7 w-7 ${flip ? '-scale-x-100' : ''}`} />
        </button>
    );
}

/** What this house is, what it could be, and what that costs. */
function HouseCard({ area, index, onBuy, onClose }: { area: number; index: number; onBuy: () => void; onClose: () => void }) {
    const save = useStore((s) => s.save);
    const h = save.houses[area][index];
    const cost = houseCost(save, area, index);
    const can = cost !== null && cost <= save.wallet;
    const pic = (level: number, cls: string) => (
        <span aria-hidden="true" className={`block [&>svg]:h-full [&>svg]:w-full ${cls}`} dangerouslySetInnerHTML={{ __html: houseSvg(area, level, h.paint) }} />
    );
    return (
        <div className="anim-pop relative rounded-3xl border-4 border-ink bg-[#f4f9fd] p-3">
            <div className="absolute right-1 top-1">
                <RoundButton icon="close" label="Close" onClick={onClose} />
            </div>
            <div className="flex items-end justify-center gap-3">
                {pic(h.level, cost === null ? 'h-28 w-20' : 'h-20 w-14')}
                {cost !== null && (
                    <>
                        <Icon name="next" className="mb-5 h-7 w-7" />
                        {pic(h.level + 1, 'h-28 w-20')}
                    </>
                )}
            </div>
            <div className="mt-2 flex justify-center gap-2">
                {PAINT.map((p, i) => (
                    <button
                        key={p.roof}
                        type="button"
                        aria-label={`Colour ${i + 1}`}
                        className={`h-9 w-9 rounded-full border-[3px] active:scale-90 ${h.paint === i ? 'border-ink' : 'border-white'}`}
                        style={{ background: p.roof }}
                        onClick={() => {
                            tap();
                            paintHouse(area, index, i);
                        }}
                    />
                ))}
            </div>
            {cost === null ? (
                <div className="mt-3 flex h-[50px] items-center justify-center gap-1" role="img" aria-label="Finished">
                    {Array.from({ length: MAX_LEVEL }, (_, i) => (
                        <Icon key={i} name="star" className="h-8 w-8" />
                    ))}
                </div>
            ) : (
                <button
                    type="button"
                    aria-label="Build"
                    disabled={!can}
                    className={`mt-3 flex h-[50px] w-full items-center justify-center gap-2 ${can ? 'btn bg-sun' : 'rounded-2xl bg-[#dbe9f5] opacity-60'}`}
                    onClick={onBuy}
                >
                    <Icon name={can ? 'up' : 'lock'} className="h-7 w-7" />
                    <Coins n={cost} />
                </button>
            )}
        </div>
    );
}

export default function MainMenu() {
    const save = useStore((s) => s.save);
    const [panel, setPanel] = useState<'none' | 'shop' | 'journal'>('none');
    const [area, setArea] = useState(() => areaOfJob(Math.min(JOBS.length, save.currentJob)));
    const [job, setJob] = useState(save.currentJob);
    const [house, setHouse] = useState<number | null>(null);
    const [built, setBuilt] = useState<{ index: number; seq: number } | null>(null);
    const timer = useRef(0);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    const a = AREAS[area];
    const open = areaOpen(save, area);
    const nextLocked = area < AREAS.length - 1 && !areaOpen(save, area + 1);
    // A locked area shows what its neighbour still has to do.
    const goalArea = open ? area : area - 1;
    const counting = !open || nextLocked;
    const have = counting ? townPoints(save, goalArea) : houseLevels(save, area);
    const need = counting ? AREAS[goalArea].need : save.houses[area].length * MAX_LEVEL;
    const jobs = JOBS.filter((j) => j.id >= a.first && j.id <= a.last);
    const sel = job >= a.first && job <= a.last ? job : Math.min(a.last, save.unlocked);
    const dark = area === 2;
    const rookie = houseLevels(save, 0) === 0;

    const go = (to: number) => {
        window.clearTimeout(timer.current);
        setHouse(null);
        setBuilt(null);
        setArea(to);
    };

    const buy = () => {
        if (house === null || !buyHouse(area, house)) return;
        sfx.unlock();
        sfx.stomp();
        sfx.upgrade();
        buzz('success');
        setBuilt({ index: house, seq: (built?.seq ?? 0) + 1 });
        setHouse(null);
        if (nextLocked && areaOpen(store.get().save, area + 1)) {
            // Earned the next area: let the new house land, then go and look.
            timer.current = window.setTimeout(() => {
                sfx.complete();
                go(area + 1);
            }, 1700);
        }
    };

    return (
        <div className="relative h-full overflow-hidden font-game font-bold text-ink" style={{ background: LOOKS[area].sky }}>
            <div className="relative flex h-full flex-col px-4 pb-safe-bottom pt-safe-top">
                <div className={`relative z-10 flex items-center ${dark ? 'text-white' : ''}`}>
                    <div className="flex flex-1 items-center gap-1.5 text-xl tabular-nums">
                        <Icon name="coin" className="h-7 w-7" />
                        {save.wallet}
                    </div>
                    <RoundButton icon="scoop" label="Upgrades" onClick={() => setPanel('shop')} />
                    <RoundButton icon="book" label="Journal" onClick={() => setPanel('journal')} />
                    <RoundButton icon={save.soundOn ? 'sound' : 'mute'} label="Sound" onClick={() => toggleSound()} />
                </div>

                <div className={`relative z-10 flex items-center justify-between ${dark ? 'text-white' : ''}`}>
                    <RoundButton icon="next" flip label="Previous area" onClick={() => go(area - 1)} className={`rounded-full bg-white ${area === 0 ? 'invisible' : ''}`} />
                    <div className="min-w-0 flex-1 px-2 text-center">
                        <h1 className="truncate text-[26px] leading-tight">{a.name}</h1>
                        <div className="mx-auto flex max-w-[210px] items-center gap-1.5 text-sm leading-none tabular-nums" role="img" aria-label={`${have} of ${need}`}>
                            <Icon name={counting ? 'star' : 'house'} className="h-5 w-5" />
                            {counting && <Icon name="house" className="-ml-1 h-5 w-5" />}
                            <span className="h-3.5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-white">
                                <span className="block h-full bg-sun transition-[width] duration-500" style={{ width: `${Math.min(100, (100 * have) / need)}%` }} />
                            </span>
                            {Math.min(have, need)}/{need}
                            {counting && <Icon name="lock" className="h-5 w-5" />}
                        </div>
                    </div>
                    <RoundButton icon="next" label="Next area" onClick={() => go(area + 1)} className={`rounded-full bg-white ${area === AREAS.length - 1 || !open ? 'invisible' : ''}`} />
                </div>

                <div className="relative mx-auto min-h-0 w-full max-w-[560px] flex-1">
                    <div key={area} className={`anim-fade absolute inset-0 ${open ? '' : 'opacity-60'}`}>
                        <Town
                            area={area}
                            houses={save.houses[area]}
                            locked={!open}
                            selected={house}
                            affordable={save.houses[area].map((_, i) => open && (houseCost(save, area, i) ?? Infinity) <= save.wallet)}
                            built={built}
                            hint={rookie}
                            onSelect={(i) => {
                                if (i !== null) tap();
                                setHouse(i === house ? null : i);
                            }}
                        />
                    </div>
                    {!open && (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Icon name="lock" className="h-24 w-24" />
                        </div>
                    )}
                </div>

                <div className="relative z-10 flex min-h-[216px] flex-col justify-end pt-2">
                    {house !== null ? (
                        <HouseCard key={house} area={area} index={house} onBuy={buy} onClose={() => setHouse(null)} />
                    ) : open ? (
                        <>
                            <div className={`text-center text-xl leading-tight ${dark ? 'text-white' : ''}`}>{getJob(sel).name}</div>
                            <div className="mb-3 mt-1.5 flex gap-2">
                                {jobs.map((j) => {
                                    const can = j.id <= save.unlocked;
                                    return (
                                        <button
                                            key={j.id}
                                            type="button"
                                            disabled={!can}
                                            aria-label={j.name}
                                            className={`flex h-[50px] flex-1 flex-col items-center justify-center rounded-2xl border-[3px] ${
                                                j.id === sel ? 'border-ink bg-white' : can ? 'border-transparent bg-white' : 'border-transparent bg-white/50'
                                            }`}
                                            onClick={() => {
                                                tap();
                                                setJob(j.id);
                                            }}
                                        >
                                            {can ? (
                                                <>
                                                    <span className="text-xl leading-none">{j.id}</span>
                                                    <StarRow n={save.stars[String(j.id)] ?? 0} size="h-4 w-4" />
                                                </>
                                            ) : (
                                                <Icon name="lock" className="h-6 w-6 opacity-60" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="grid gap-2.5 pb-1">
                                <MainButton onClick={() => playJob(sel)}>Play</MainButton>
                                <DailyButton from="menu" />
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
            {panel === 'shop' && <ShopPanel onClose={() => setPanel('none')} />}
            {panel === 'journal' && <JournalPanel onClose={() => setPanel('none')} />}
        </div>
    );
}
