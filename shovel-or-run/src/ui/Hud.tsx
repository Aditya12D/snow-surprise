/**
 * In-game HUD: a React overlay above the Pixi canvas, icons and numbers only.
 * Everything lives in the top strip, clear of the street. Words that react to
 * play are the scene's job (one callout at a time, see say() in scene.ts).
 *
 * The overlay is pointer-events-none so touches reach the canvas; controls opt
 * back in with pointer-events-auto.
 */
import { useEffect, useState } from 'react';
import { multiplier, type PowerId } from '../game/content.ts';
import { sfx } from '../game/audio.ts';
import { setOverlay, useStore } from '../state/store.ts';
import Icon from './Icon.tsx';
import GameOverlays from './Overlays.tsx';

function fmtTime(sec: number): string {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** First run only: a fingertip showing the drag, gone at the first touch. */
function DragGhost() {
    const [on, setOn] = useState(true);
    useEffect(() => {
        const off = () => setOn(false);
        window.addEventListener('pointerdown', off, { once: true });
        window.addEventListener('keydown', off, { once: true });
        return () => {
            window.removeEventListener('pointerdown', off);
            window.removeEventListener('keydown', off);
        };
    }, []);
    if (!on) return null;
    return <div data-ghost className="anim-drag absolute bottom-[24%] left-1/2 h-14 w-14 rounded-full border-4 border-ink bg-white/90" />;
}

/** What's active, each in a ring that empties as it runs out. */
function Powers() {
    const powers = useStore((s) => s.powers);
    return (
        <div data-powers className="absolute left-1/2 top-full flex -translate-x-1/2 gap-1.5">
            {(Object.entries(powers) as [PowerId, number][]).map(([id, left]) => (
                <span
                    key={id}
                    role="img"
                    aria-label={`${id} active`}
                    className={`anim-pop flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink ${left <= 0.3 ? 'animate-pulse' : ''}`}
                    style={{ background: `conic-gradient(var(--color-sun) ${left * 360}deg, var(--color-ink) 0)` }}
                >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white">
                        <Icon name={id} className="h-5 w-5" />
                    </span>
                </span>
            ))}
        </div>
    );
}

export default function Hud() {
    const cleared = useStore((s) => s.drivewaysCleared);
    const total = useStore((s) => s.drivewaysTotal);
    const timeLeft = useStore((s) => s.timeLeft);
    const mult = useStore((s) => multiplier(s.combo));
    const hearts = useStore((s) => s.hearts);
    const maxHearts = useStore((s) => s.maxHearts);
    const tips = useStore((s) => s.tips);
    const overlay = useStore((s) => s.overlay);
    const paused = useStore((s) => s.paused);
    const firstRun = useStore((s) => s.save.jobsDone === 0);

    const playing = overlay === 'none';
    const urgent = timeLeft <= 10 && playing;

    return (
        <div className="pointer-events-none absolute inset-0 z-20 select-none font-game font-bold text-white">
            <div data-hud className="grid grid-cols-[1fr_auto_1fr] items-start px-3 pt-safe-top">
                <div className="flex flex-col items-start gap-1">
                    <div className="flex" role="img" aria-label={`${hearts} of ${maxHearts} hearts`}>
                        {Array.from({ length: maxHearts }, (_, i) => (
                            <Icon key={i} name={i < hearts ? 'heart' : 'heartOff'} className="-mr-0.5 h-6 w-6" />
                        ))}
                    </div>
                    <div className="hud-text flex items-center gap-1 text-lg leading-none tabular-nums">
                        <Icon name="coin" />
                        <span data-hud-tips>{tips}</span>
                        {mult > 1 && <span key={mult} className="anim-pop ml-0.5 text-sun">x{mult}</span>}
                    </div>
                </div>

                <div className="relative">
                    <div data-hud-time className={`hud-text text-[32px] leading-none tabular-nums ${urgent ? 'animate-pulse text-coral' : ''}`}>
                        {fmtTime(timeLeft)}
                    </div>
                    <Powers />
                </div>

                <div className="flex items-center justify-end gap-2.5">
                    <div className="hud-text flex items-center gap-1 text-lg leading-none tabular-nums">
                        <Icon name="house" />
                        <span data-hud-count>{cleared}/{total}</span>
                    </div>
                    <button
                        type="button"
                        aria-label="Pause"
                        className="pointer-events-auto rounded-xl bg-ink p-2.5 active:scale-90"
                        onClick={() => {
                            sfx.unlock();
                            sfx.click();
                            setOverlay('paused');
                        }}
                    >
                        <Icon name="pause" className="h-5 w-5" />
                    </button>
                </div>
            </div>

            {firstRun && playing && <DragGhost />}
            {paused && <div className="absolute inset-0 bg-ink/70" />}
            <GameOverlays />
        </div>
    );
}
