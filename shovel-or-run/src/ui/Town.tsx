/**
 * The town picture: one area's eight houses on their street. Houses come from
 * the same drawings the game scene uses (game/houses.ts). Everything that
 * moves is a CSS transform, so an idle town costs next to nothing.
 */
import { memo } from 'react';
import { SMOKE, houseShapes } from '../game/houses.ts';
import type { HouseSave } from '../game/town.ts';

interface Look {
    sky: string;
    hill: string;
    ground: string;
    front: string;
    road: string;
    pine: string;
    line: string;
}

export const LOOKS: Look[] = [
    { sky: 'linear-gradient(#bfe0f5, #e9f5fc 60%)', hill: '#d3e6f5', ground: '#eff7fd', front: '#dcebf7', road: '#a9bdd6', pine: '#4b9a77', line: '#ffffff' },
    { sky: 'linear-gradient(#b58bb8, #f6b79a 42%, #ffdcb8 65%)', hill: '#d9a3a8', ground: '#fbe9e2', front: '#eed3dc', road: '#a58aa6', pine: '#4f6f6c', line: '#fff1e6' },
    { sky: 'linear-gradient(#232c5e, #4a5aa6 60%)', hill: '#5d6fb8', ground: '#9fb1e6', front: '#8396d6', road: '#4d5a98', pine: '#3b5a8c', line: '#c9d6ff' },
];

const BACK_Y = 246;
const FRONT_Y = 512;
const plotX = (i: number) => 8 + (i % 4) * 160;
const plotY = (i: number) => (i < 4 ? BACK_Y : FRONT_Y) - 122;

const House = memo(function House({ area, level, paint, flip }: { area: number; level: number; paint: number; flip: boolean }) {
    return <g transform={flip ? 'translate(144 0) scale(-1 1)' : undefined} dangerouslySetInnerHTML={{ __html: houseShapes(area, level, paint) }} />;
});

/** It was only ever pretending to be a house. */
function Eyes({ className }: { className: string }) {
    return (
        <g className={className}>
            {[44, 100].map((x) => (
                <g key={x}>
                    <circle cx={x} cy="46" r="17" fill="#fff6c9" stroke="#17223b" strokeWidth="4" />
                    <circle cx={x} cy="51" r="7" fill="#17223b" />
                </g>
            ))}
        </g>
    );
}

function Pine({ x, y, s, fill, lit }: { x: number; y: number; s: number; fill: string; lit: boolean }) {
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M-4 0H4V-12H-4Z" fill="#7a4b2e" />
            <path d="M-26 -10L0 -48L26 -10ZM-20 -32L0 -66L20 -32ZM-13 -52L0 -80L13 -52Z" fill={fill} />
            <path d="M-7 -65L0 -80L7 -65Q0 -58 -7 -65ZM-20 -12Q-10 -20 -4 -11Z" fill="#fff" />
            {lit && (
                <>
                    <circle cx="-9" cy="-20" r="3.5" fill="#ff6b6b" />
                    <circle cx="8" cy="-27" r="3.5" fill="#ffe08a" />
                    <circle cx="-4" cy="-42" r="3.5" fill="#9fe7ff" />
                    <circle cx="13" cy="-15" r="3.5" fill="#7df2c0" />
                </>
            )}
        </g>
    );
}

function Lamp({ x, y }: { x: number; y: number }) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <circle cy="-46" r="24" fill="#ffe08a" opacity="0.28" />
            <path d="M-2.500 0V-38H2.500V0ZM-7 -38H7V-56H-7Z" fill="#2a3a5c" />
            <rect x="-4" y="-53" width="8" height="12" rx="2" fill="#ffe6a0" />
            <rect x="-9" y="-61" width="18" height="6" rx="3" fill="#fff" />
        </g>
    );
}

const COATS = ['#e25058', '#3e7bd6', '#63b49a', '#8f78e6'];

function Walker({ n }: { n: number }) {
    const back = n % 2 === 1;
    return (
        <g transform={back ? `translate(640 ${316}) scale(-1 1)` : `translate(0 ${300})`}>
            <g className="anim-stroll" style={{ animationDelay: `${-4 - n * 7.3}s`, animationDuration: `${24 + n * 5}s` }}>
                <g className="anim-hop">
                    <path d="M-6 0V-8M6 0V-8" stroke="#17223b" strokeWidth="5" strokeLinecap="round" />
                    <rect x="-11" y="-32" width="22" height="25" rx="9" fill={COATS[n]} />
                    <circle cy="-39" r="10" fill="#ffd9b8" />
                    <path d="M-11 -41Q-10 -53 0 -53Q10 -53 11 -41Z" fill={COATS[(n + 2) % 4]} />
                    <circle cy="-54" r="4" fill="#fff" />
                    <circle cx="5" cy="-38" r="1.7" fill="#17223b" />
                </g>
            </g>
        </g>
    );
}

const FLAKES = Array.from({ length: 12 }, (_, i) => ({ x: (i * 137) % 640, r: 2.5 + (i % 3), d: -((i * 2.3) % 9) }));
const PUFFS = Array.from({ length: 10 }, (_, i) => ({ dx: Math.cos((i / 10) * Math.PI * 2) * 88, dy: Math.sin((i / 10) * Math.PI * 2) * 50 - 18 }));

export default function Town({
    area,
    houses,
    locked,
    selected,
    affordable,
    built,
    hint,
    onSelect,
}: {
    area: number;
    houses: HouseSave[];
    locked: boolean;
    selected: number | null;
    affordable: boolean[];
    /** the house that was just upgraded; `seq` restarts the animation */
    built: { index: number; seq: number } | null;
    hint: boolean;
    onSelect: (index: number | null) => void;
}) {
    const look = LOOKS[area];
    const total = houses.reduce((n, h) => n + h.level, 0);
    const finest = houses.reduce((m, h, i) => (h.level > houses[m].level ? i : m), 0);
    return (
        <svg viewBox="0 0 640 548" className="block h-full w-full overflow-visible" onClick={() => onSelect(null)}>
            {/* ---- backdrop, drawn far past the edges to fill any screen ---- */}
            {area === 1 && <circle cx="492" cy="52" r="46" fill="#fff0cf" opacity="0.9" />}
            {area === 2 && (
                <>
                    <path d="M-60 40Q120 -70 300 10T700 -30V50Q480 30 300 84T-60 110Z" fill="#7df2c0" opacity="0.22" />
                    <path d="M-60 84Q160 0 340 58T700 30V80Q480 84 320 120T-60 140Z" fill="#c9a6ff" opacity="0.2" />
                    {[40, 130, 210, 305, 390, 470, 560, 610].map((x, i) => (
                        <circle key={x} cx={x} cy={-30 + ((i * 47) % 110)} r={1.8 + (i % 3) * 0.7} fill="#fff" opacity="0.9" />
                    ))}
                </>
            )}
            <path d="M-400 190Q-120 90 60 142Q200 70 350 138Q500 66 640 140Q800 90 1040 190V420H-400Z" fill={look.hill} />
            <path d="M-400 214Q0 176 320 196T1040 210V1400H-400Z" fill={look.ground} />
            {[[84, 176, 0.9], [162, 192, 1.15], [322, 190, 1.2], [480, 192, 1.1], [566, 176, 0.9], [-30, 200, 1.1], [668, 200, 1.1]].map(([x, y, s]) => (
                <Pine key={x} x={x} y={y} s={s} fill={look.pine} lit={total >= 12} />
            ))}
            <rect x="-400" y="262" width="1440" height="64" fill={look.road} />
            <rect x="-400" y="256" width="1440" height="9" fill={look.line} />
            {total >= 8 && Array.from({ length: 14 }, (_, i) => <rect key={i} x={-60 + i * 56} y="291" width="28" height="5" rx="2.500" fill="#ffe08a" />)}
            <path d="M-400 326H1040V1400H-400Z" fill={look.front} />
            <path d="M-400 330Q-380 318 -360 330H1040V320H-400Z" fill={look.line} />

            {total >= 5 && [160, 320, 480].map((x) => <Lamp key={x} x={x} y={262} />)}

            {houses.map((h, i) => {
                const smoke = SMOKE[area][h.level];
                const flip = i % 2 === 1;
                const fresh = built?.index === i;
                const order = (
                    <g
                        key={i}
                        transform={`translate(${plotX(i)} ${plotY(i)})`}
                        role="button"
                        aria-label={`House ${i + 1}, level ${h.level}`}
                        className={locked ? '' : 'pointer-events-auto cursor-pointer'}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!locked) onSelect(i);
                        }}
                    >
                        <rect x="-8" y="-60" width="160" height="196" fill="#ffffff" opacity="0" />
                        {selected === i && <ellipse cx="72" cy="122" rx="82" ry="17" fill="#ffb23e" stroke="#17223b" strokeWidth="4" />}
                        <g key={fresh ? `b${built.seq}` : 'h'} className={`town-house ${fresh ? 'anim-built' : ''}`}>
                            {smoke && !locked && (
                                <g>
                                    {[0, 1.2, 2.4].map((d) => (
                                        <circle key={d} cx={flip ? 144 - smoke[0] : smoke[0]} cy={smoke[1]} r="8" fill="#fff" className="anim-smoke" style={{ animationDelay: `${-d - i * 0.4}s` }} />
                                    ))}
                                </g>
                            )}
                            <House area={area} level={h.level} paint={h.paint} flip={flip} />
                            {fresh ? <Eyes className="anim-startle" /> : i === finest && h.level > 0 && !locked && <Eyes className="anim-peek" />}
                        </g>
                        {fresh &&
                            PUFFS.map((p, k) => (
                                <circle
                                    key={`${built.seq}-${k}`}
                                    cx="72"
                                    cy="84"
                                    r="17"
                                    fill={k % 3 === 0 ? '#ffc93e' : '#ffffff'}
                                    className="anim-puff"
                                    style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px` } as React.CSSProperties}
                                />
                            ))}
                        {affordable[i] && selected !== i && (
                            <g transform="translate(128 112)">
                                <g className={hint && i === 0 ? 'anim-tap' : ''}>
                                    <circle r="16" fill="#7df2c0" stroke="#17223b" strokeWidth="4" />
                                    <path d="M0 8V-7M-7 -1L0 -8L7 -1" fill="none" stroke="#17223b" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />
                                </g>
                            </g>
                        )}
                    </g>
                );
                return order;
            })}

            {/* foreground corners: only tall phones have room to show them */}
            <g className="pointer-events-none">
                <ellipse cx="40" cy="640" rx="150" ry="34" fill="#fff" opacity={area === 2 ? 0.25 : 0.7} />
                <ellipse cx="610" cy="636" rx="160" ry="36" fill="#fff" opacity={area === 2 ? 0.25 : 0.7} />
                <Pine x={34} y={648} s={1.3} fill={look.pine} lit={total >= 12} />
                <Pine x={612} y={646} s={1.4} fill={look.pine} lit={total >= 12} />
                {area < 2 &&
                    [[130, 70, 1], [430, 6, 1.25]].map(([x, y, k]) => (
                        <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M-58 0Q-66 -22 -40 -24Q-32 -46 -6 -38Q16 -56 32 -32Q58 -32 56 0Z" fill="#fff" opacity={area === 0 ? 0.75 : 0.4} />
                    ))}
            </g>

            {!locked && (
                <g className="pointer-events-none">
                    {Array.from({ length: Math.min(4, Math.ceil(total / 4)) }, (_, n) => (
                        <Walker key={n} n={n} />
                    ))}
                </g>
            )}
            <g className="pointer-events-none" fill="#fff">
                {FLAKES.map((f) => (
                    <circle key={f.x} cx={f.x} cy="-10" r={f.r} opacity="0.85" className="anim-flake" style={{ animationDelay: `${f.d}s`, animationDuration: `${7 + f.r}s` }} />
                ))}
            </g>
        </svg>
    );
}


