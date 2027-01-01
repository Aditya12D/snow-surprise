/** Main menu: reached from pause and result cards, never shown on boot. */
import { useState } from 'react';
import { JOBS, getJob } from '../game/content.ts';
import { playJob, toggleSound, useStore } from '../state/store.ts';
import { DailyButton } from './Daily.tsx';
import Hero from './Hero.tsx';
import Icon from './Icon.tsx';
import { IconButton, JournalPanel, MainButton, ShopPanel, StarRow, tap } from './Overlays.tsx';

export default function MainMenu() {
    const save = useStore((s) => s.save);
    const [panel, setPanel] = useState<'none' | 'shop' | 'journal'>('none');
    const [sel, setSel] = useState(Math.max(1, Math.min(JOBS.length, save.currentJob)));

    return (
        <div className="relative h-full overflow-hidden bg-[#cfe2f4] font-game font-bold text-ink">
            <div className="absolute -inset-x-1/4 bottom-0 h-[46%] rounded-t-[50%] bg-[#eaf3fb]" />
            <div className="relative flex h-full flex-col px-5 pb-safe-bottom pt-safe-top">
                <div className="flex items-center gap-1.5 text-xl tabular-nums">
                    <Icon name="coin" className="h-7 w-7" />
                    {save.wallet}
                </div>

                <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
                    <h1 className="text-center text-[clamp(38px,8vh,60px)] leading-[0.9]">
                        Shovel
                        <br />
                        or Run!
                    </h1>
                    <Hero className="mt-2 min-h-0 w-full max-w-[340px] shrink" />
                </div>

                <div className="mt-3 text-center text-2xl leading-tight">{getJob(sel).name}</div>
                <div className="mb-3 mt-2 grid grid-cols-5 gap-2">
                    {JOBS.map((j) => {
                        const open = j.id <= save.unlocked;
                        return (
                            <button
                                key={j.id}
                                type="button"
                                disabled={!open}
                                aria-label={j.name}
                                className={`flex h-[52px] flex-col items-center justify-center rounded-2xl border-[3px] ${
                                    j.id === sel ? 'border-ink bg-white' : open ? 'border-transparent bg-white' : 'border-transparent bg-white/50'
                                }`}
                                onClick={() => {
                                    tap();
                                    setSel(j.id);
                                }}
                            >
                                {open ? (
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
                <div className="grid gap-3">
                    <MainButton onClick={() => playJob(sel)}>Play</MainButton>
                    <DailyButton from="menu" />
                    <div className="flex gap-2 pb-1">
                        <IconButton icon="scoop" label="Upgrades" onClick={() => setPanel('shop')} />
                        <IconButton icon="book" label="Journal" onClick={() => setPanel('journal')} />
                        <IconButton icon={save.soundOn ? 'sound' : 'mute'} label="Sound" onClick={() => toggleSound()} />
                    </div>
                </div>
            </div>
            {panel === 'shop' && <ShopPanel onClose={() => setPanel('none')} />}
            {panel === 'journal' && <JournalPanel onClose={() => setPanel('none')} />}
        </div>
    );
}
