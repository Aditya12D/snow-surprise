/**
 * Game content + layout constants for "Shovel or Run!".
 * Everything is in DESIGN UNITS (720 wide world, 1280 tall).
 */

export const DESIGN_W = 720;
export const DESIGN_H = 1280;

/* ------------------------------------------------------------------ */
/* Street layout                                                       */
/* ------------------------------------------------------------------ */

export const ROW_Y = [250, 520, 790, 1060];
export const ROAD = { x: 286, w: 148, laneL: 318, laneR: 402 };
export const DRIVE_W = 124;
export const DRIVE_H = 104;
export const HOUSE_W = 144;
export const HOUSE_H = 126;
export const HOUSE_X = { L: 6, R: 570 };
export const DRIVE_X = { L: 150, R: 446 };
export const CELL_COLS = 3;
export const CELL_ROWS = 4;
export const CELLS_PER_DW = CELL_COLS * CELL_ROWS;

export type Side = 'L' | 'R';

export interface DwRect {
    key: string;
    side: Side;
    row: number;
    x: number;
    y: number;
    w: number;
    h: number;
}

export const ALL_DWS: DwRect[] = (() => {
    const out: DwRect[] = [];
    for (const side of ['L', 'R'] as const) {
        for (let row = 0; row < 4; row++) {
            out.push({
                key: `${side}${row}`,
                side,
                row,
                x: DRIVE_X[side],
                y: ROW_Y[row] - DRIVE_H / 2,
                w: DRIVE_W,
                h: DRIVE_H,
            });
        }
    }
    return out;
})();

export function getDw(key: string): DwRect {
    return ALL_DWS.find((d) => d.key === key)!;
}

export function cellCenter(dw: DwRect, idx: number): { x: number; y: number } {
    const col = idx % CELL_COLS;
    const row = Math.floor(idx / CELL_COLS);
    return {
        x: dw.x + ((col + 0.5) * dw.w) / CELL_COLS,
        y: dw.y + ((row + 0.5) * dw.h) / CELL_ROWS,
    };
}

export function cellRect(dw: DwRect, idx: number): { x: number; y: number; w: number; h: number } {
    const col = idx % CELL_COLS;
    const row = Math.floor(idx / CELL_COLS);
    return {
        x: dw.x + (col * dw.w) / CELL_COLS,
        y: dw.y + (row * dw.h) / CELL_ROWS,
        w: dw.w / CELL_COLS,
        h: dw.h / CELL_ROWS,
    };
}

/* ------------------------------------------------------------------ */
/* Weird things (journal collectibles)                                 */
/* ------------------------------------------------------------------ */

export interface ItemDef {
    id: string;
    emoji: string;
    name: string;
    blurb: string;
}

export const ITEMS: ItemDef[] = [
    { id: 'duck', emoji: '🦆', name: 'Rubber Duck', blurb: 'Squeaks in a blizzard. Demands cocoa.' },
    { id: 'sock', emoji: '🧦', name: 'Lost Sock', blurb: "The dryer's final victim." },
    { id: 'tuba', emoji: '🎺', name: 'Buried Tuba', blurb: "Someone's been practicing under the snow." },
    { id: 'clock', emoji: '⏰', name: 'Alarm Clock', blurb: 'Still set for 6:00 AM. Pure evil.' },
    { id: 'frog', emoji: '🐸', name: 'Frozen Frog', blurb: "Ribbit. (It's fine. Probably.)" },
    { id: 'ice', emoji: '🧊', name: 'Mystery Ice Cube', blurb: 'Contains one (1) prehistoric mosquito.' },
    { id: 'ufo', emoji: '🛸', name: 'Tiny UFO', blurb: 'Double-parked since 1947.' },
    { id: 'hat', emoji: '🎩', name: 'Fancy Hat', blurb: 'The snow has taste.' },
    { id: 'cheese', emoji: '🧀', name: 'Cheese Wheel', blurb: 'Aged under a drift. Extra frosty.' },
    { id: 'bone', emoji: '🦴', name: 'Dino Bone', blurb: "Grandpa's 'definitely a rock'. It wasn't." },
    { id: 'handheld', emoji: '🎮', name: 'Frozen Handheld', blurb: 'High score: SNOW. Save file: icicle.' },
    { id: 'disco', emoji: '🪩', name: 'Disco Ball', blurb: "The cul-de-sac's hottest secret." },
    { id: 'teddy', emoji: '🧸', name: 'Snow Teddy', blurb: 'Lost, cold, and judging you a little.' },
    { id: 'cake', emoji: '🎂', name: 'Birthday Cake', blurb: 'Nobody knows whose. Everyone wants a slice.' },
    { id: 'doorbell', emoji: '🔔', name: 'Angry Doorbell', blurb: 'Dropped by a house. It rings YOU.' },
];

export function itemById(id: string): ItemDef {
    return ITEMS.find((i) => i.id === id) ?? ITEMS[0];
}

/* ------------------------------------------------------------------ */
/* Upgrades                                                            */
/* ------------------------------------------------------------------ */

export type UpgradeId = 'scoop' | 'boots' | 'mittens' | 'cocoa';

export interface UpgradeDef {
    id: UpgradeId;
    icon: string;
    name: string;
    blurb: string;
    effect: string;
    costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
    {
        id: 'scoop',
        icon: '🪏',
        name: 'Big Scoop',
        blurb: 'Clears a wider patch of snow with every swing.',
        effect: '+6 shovel reach per level',
        costs: [1800, 6000, 16000],
    },
    {
        id: 'boots',
        icon: '🥾',
        name: 'Snow Boots',
        blurb: 'Walk faster, even through deep snow.',
        effect: '+10% walk speed per level',
        costs: [1500, 5000, 13000],
    },
    {
        id: 'mittens',
        icon: '🧤',
        name: 'Cozy Mittens',
        blurb: 'Keeps your CLEAN combo alive for longer.',
        effect: '+0.35s combo window per level',
        costs: [1200, 4000, 11000],
    },
    {
        id: 'cocoa',
        icon: '☕',
        name: 'Hot Cocoa',
        blurb: 'Warms you up with an extra heart per level.',
        effect: '+1 heart per level',
        costs: [2500, 9000],
    },
];

/* Monthly tuning helpers — single source of truth for scene + UI */
export function tuning(upgrades: Record<string, number>) {
    const lv = (id: UpgradeId) => upgrades[id] ?? 0;
    return {
        scoopRadius: 28 + 6 * lv('scoop'),
        walkSpeed: 280 * (1 + 0.1 * lv('boots')),
        comboWindow: 2.0 + 0.35 * lv('mittens'),
        maxHearts: 3 + lv('cocoa'),
    };
}

/* ------------------------------------------------------------------ */
/* Jobs                                                                */
/* ------------------------------------------------------------------ */

export type HazardType = 'mimic' | 'sinkhole' | 'portal';

export interface PlacedItem {
    item: string;
    dw: string;
    cell: number;
}
export interface PlacedHazard {
    type: HazardType;
    dw: string;
    cell: number;
}

/** What one snowfall buries. */
export interface Wave {
    items: PlacedItem[];
    hazards: PlacedHazard[];
}

export interface JobDef {
    id: number;
    name: string;
    tagline: string;
    time: number;
    dws: string[];
    /** One entry per snowfall: clear the street and the next one buries it again. */
    waves: Wave[];
    snowballs?: { interval: number; speed: number };
    traffic: boolean;
    par: [number, number, number];
    hint: string;
    /** After this many driveways are cleared, that driveway's HOUSE wakes up (0 = never). */
    houseAt: number;
    /** Slower, kinder mimics (first job only). */
    gentle: boolean;
    /** Set on the Daily Mystery Street: the UTC day it belongs to. */
    dayKey: string | null;
}

interface JobSpec {
    name: string;
    tagline: string;
    time: number;
    dws: string[];
    items: string[];
    hazards: HazardType[];
    snowballs?: { interval: number; speed: number };
    traffic?: boolean;
    par: [number, number, number];
    hint: string;
    /** Snowfalls (default 1). Surprises build up to the full `hazards` list by the last one. */
    waves?: number;
    /** Driveway of the LAST snowfall whose house wakes up. */
    houseAt?: number;
    gentle?: boolean;
    /** Hand-placed hazards for the first visit (replays are shuffled). */
    placed?: PlacedHazard[];
}

const JOB_SPECS: JobSpec[] = [
    {
        name: 'Maple Street',
        tagline: 'A nice, normal street. Probably.',
        time: 60,
        dws: ['L0', 'R0', 'L1', 'R1'],
        items: ['duck', 'sock'],
        hazards: ['mimic'],
        // On the very first driveway: the hook has to land within seconds.
        placed: [{ type: 'mimic', dw: 'L0', cell: 1 }],
        gentle: true,
        houseAt: 4,
        par: [700, 1200, 1800],
        hint: 'Drag anywhere to walk — your shovel clears snow in front of you.',
    },
    {
        name: 'Birch Lane',
        tagline: 'Did that snow pile just blink?',
        time: 55,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2'],
        items: ['tuba', 'clock', 'frog'],
        hazards: ['mimic'],
        par: [800, 1300, 1950],
        hint: 'Big lumpy mounds are suspicious. Swing twice — or get ready to run!',
    },
    {
        name: 'Cocoa Court',
        waves: 2,
        tagline: 'Watch your step. Seriously.',
        time: 85,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2'],
        items: ['ice', 'ufo', 'hat'],
        hazards: ['mimic', 'sinkhole'],
        par: [1800, 3000, 4500],
        hint: 'Some snow hides holes. Falling in costs your combo — not your day.',
    },
    {
        name: 'Pinewood Place',
        waves: 2,
        tagline: 'The piles are getting organised.',
        time: 85,
        dws: ['L0', 'R0', 'R1', 'L2', 'R2', 'L3'],
        items: ['cheese', 'bone', 'handheld'],
        hazards: ['mimic', 'mimic', 'sinkhole'],
        houseAt: 3,
        par: [2000, 3500, 5200],
        hint: 'When a mimic wakes up: run, or face it and BONK it with your shovel.',
    },
    {
        name: 'Frosty Fir Way',
        waves: 2,
        tagline: 'Something big is rolling down the road.',
        time: 90,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3'],
        items: ['disco', 'duck', 'teddy'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 5.5, speed: 230 },
        par: [2000, 3400, 5000],
        hint: 'Snowballs roll down the road. Portals fling you to a fresh driveway!',
    },
    {
        name: 'Snowbank Row',
        waves: 2,
        tagline: 'Honk honk. Coming through!',
        time: 90,
        dws: ['L0', 'R0', 'L1', 'R1', 'R2', 'L3', 'R3'],
        items: ['clock', 'ufo', 'cake'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        houseAt: 4,
        snowballs: { interval: 5.0, speed: 250 },
        traffic: true,
        par: [2000, 3400, 5000],
        hint: 'Watch for cars and rolling snowballs when you cross the road.',
    },
    {
        name: 'Icicle Alley',
        waves: 3,
        tagline: 'Every driveway has a secret.',
        time: 125,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['tuba', 'ice', 'hat', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 4.5, speed: 260 },
        traffic: true,
        par: [3500, 6000, 9000],
        hint: 'Keep the combo going: chain snowy cells and fresh driveways back-to-back.',
    },
    {
        name: "Yeti's End",
        waves: 3,
        tagline: 'The neighbours are… big. And fluffy.',
        time: 125,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['frog', 'cheese', 'bone', 'teddy'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        houseAt: 3,
        snowballs: { interval: 4.2, speed: 270 },
        traffic: true,
        par: [3500, 6200, 9400],
        hint: 'A whole street of secrets. Plan your route: top to bottom, house to house.',
    },
    {
        name: 'Blizzard Boulevard',
        waves: 3,
        tagline: "The snow isn't even pretending anymore.",
        time: 120,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['handheld', 'ufo', 'cake', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.6, speed: 290 },
        traffic: true,
        par: [3600, 6200, 9400],
        hint: 'Eight driveways, four mimics, one deadline. Shovel smart — or run fast.',
    },
    {
        name: 'North Pole Close',
        waves: 3,
        tagline: 'The last street before the 25th. Good luck!',
        time: 120,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['duck', 'tuba', 'clock', 'teddy', 'hat'],
        houseAt: 5,
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.2, speed: 310 },
        traffic: true,
        par: [3800, 6600, 10000],
        hint: 'Festive finale! Chain your combos, bonk every mimic, find every thing.',
    },
];

function mulberry32(seed: number) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildJob(spec: JobSpec, index: number, seed?: number): JobDef {
    const shuffled = seed !== undefined;
    const rng = mulberry32(shuffled ? seed : 1337 + index * 977);
    const count = spec.waves ?? 1;
    const waves: Wave[] = [];
    for (let w = 0; w < count; w++) {
        const share = Math.ceil((spec.hazards.length * (w + 1)) / count);
        waves.push(
            layOut(
                spec.dws,
                spec.items.filter((_, i) => i % count === w),
                // the tail of the list is the nastier stuff, so take it from the front
                spec.hazards.slice(0, share),
                shuffled ? [] : w === 0 ? (spec.placed ?? []) : [],
                rng
            )
        );
    }
    const n = spec.dws.length;
    // Replays move the waking house too (never the very first driveway).
    const at = shuffled && index > 0 ? 2 + Math.floor(rng() * (n - 1)) : (spec.houseAt ?? 0);
    return {
        id: index + 1,
        name: spec.name,
        tagline: spec.tagline,
        time: spec.time,
        dws: spec.dws.slice(),
        waves,
        snowballs: spec.snowballs,
        traffic: !!spec.traffic,
        par: spec.par,
        hint: spec.hint,
        houseAt: spec.houseAt ? (count - 1) * n + at : 0,
        gentle: !!spec.gentle,
        dayKey: null,
    };
}

function layOut(dws: string[], itemIds: string[], types: HazardType[], placed: PlacedHazard[], rng: () => number): Wave {
    const busyByDw = new Map<string, Set<number>>();
    const takeCell = (dw: string): number | null => {
        const busy = busyByDw.get(dw) ?? new Set<number>();
        busyByDw.set(dw, busy);
        // Mimic mounds look best on an inner cell (not the very top row / bottom row edge) when possible
        const candidates = shuffle([...Array(CELLS_PER_DW).keys()], rng);
        for (const c of candidates) {
            if (!busy.has(c)) {
                busy.add(c);
                return c;
            }
        }
        return null;
    };

    // Hand-placed hazards claim their cells before anything else.
    for (const p of placed) busyByDw.set(p.dw, (busyByDw.get(p.dw) ?? new Set<number>()).add(p.cell));

    // Rotate the starting driveway so secrets spread across the street.
    const dwsA = shuffle(dws, rng);
    const dwsB = shuffle(dws, rng);
    const dwsC = shuffle(dws, rng);

    const items: PlacedItem[] = itemIds.map((item, i) => {
        const dw = dwsA[i % dwsA.length];
        const cell = takeCell(dw)!;
        return { item, dw, cell };
    });

    const hazards: PlacedHazard[] = types.map((type, i) => {
        if (placed[i]) return placed[i];
        const dw = (type === 'mimic' ? dwsB : dwsC)[i % dws.length];
        // try a second driveway if this one is full
        let cell = takeCell(dw);
        if (cell === null) {
            for (const alt of dws) {
                cell = takeCell(alt);
                if (cell !== null) return { type, dw: alt, cell };
            }
            cell = 0;
        }
        return { type, dw, cell };
    });

    return { items, hazards };
}

export const JOBS: JobDef[] = JOB_SPECS.map((spec, i) => buildJob(spec, i));

/** Same street, same contents, new hiding places: keeps replays surprising. */
export function shuffledJob(id: number, seed: number): JobDef {
    const i = Math.max(0, Math.min(JOB_SPECS.length - 1, id - 1));
    return buildJob(JOB_SPECS[i], i, seed);
}

/* ------------------------------------------------------------------ */
/* Daily Mystery Street                                                */
/* ------------------------------------------------------------------ */

/** Job id reserved for the daily street (regular jobs are 1-based). */
export const DAILY_ID = 0;

const DAY_MS = 86_400_000;

/** UTC day, matching the daily leaderboard reset: '2026-12-29'. */
export function dayKeyOf(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
}

export function previousDay(key: string): string {
    return dayKeyOf(Date.parse(`${key}T00:00:00Z`) - DAY_MS);
}

interface Twist {
    label: string;
    tagline: string;
    hint: string;
    hazards: HazardType[];
    snowballs?: { interval: number; speed: number };
    traffic?: boolean;
}

const TWISTS: Twist[] = [
    {
        label: 'Mimic Madness',
        tagline: 'Today, nearly every pile has teeth.',
        hint: 'Mimics everywhere today. Sweep once to wake, twice to BONK!',
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'mimic'],
    },
    {
        label: 'Snowball Storm',
        tagline: 'The road is one long bowling alley.',
        hint: 'Snowballs everywhere. Look both ways before you cross!',
        hazards: ['mimic', 'mimic', 'portal'],
        snowballs: { interval: 2.4, speed: 260 },
    },
    {
        label: 'Rush Hour',
        tagline: 'Everyone is late and nobody is braking.',
        hint: 'Heavy traffic today. Finish one side before you cross.',
        hazards: ['mimic', 'mimic', 'sinkhole'],
        traffic: true,
    },
    {
        label: 'Swiss Cheese Street',
        tagline: 'More hole than driveway, honestly.',
        hint: 'Holes and portals all over. Expect the unexpected!',
        hazards: ['sinkhole', 'sinkhole', 'sinkhole', 'portal', 'portal', 'mimic'],
    },
];

const DAILY_A = ['Wobbly', 'Whispering', 'Grumpy', 'Frostbite', 'Pickled', 'Midnight', 'Suspicious', 'Giggling', 'Crooked', 'Sleepy'];
const DAILY_B = ['Waffle', 'Walrus', 'Mitten', 'Icicle', 'Turnip', 'Penguin', 'Kettle', 'Snowflake', 'Badger', 'Noodle'];
const DAILY_C = ['Way', 'Lane', 'Row', 'Close', 'Crescent', 'Drive'];

/** Everyone gets the same street on the same UTC day. */
export function dailyJob(dayKey: string): JobDef {
    const dayNo = Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / DAY_MS);
    const rng = mulberry32(dayNo * 7919 + 25);
    const pick = <T,>(a: T[]): T => a[Math.floor(rng() * a.length)];
    const twist = TWISTS[dayNo % TWISTS.length];
    const spec: JobSpec = {
        name: `${pick(DAILY_A)} ${pick(DAILY_B)} ${pick(DAILY_C)}`,
        tagline: `${twist.label}: ${twist.tagline}`,
        time: 80,
        dws: shuffle(ALL_DWS.map((d) => d.key), rng).slice(0, 6).sort((a, b) => getDw(a).row - getDw(b).row),
        items: shuffle(ITEMS.filter((i) => i.id !== 'doorbell').map((i) => i.id), rng).slice(0, 4),
        hazards: twist.hazards,
        snowballs: twist.snowballs,
        traffic: twist.traffic,
        par: [1800, 3000, 4800],
        hint: twist.hint,
        waves: 2,
        houseAt: 3,
    };
    return { ...buildJob(spec, 4, dayNo * 104729 + 7), id: DAILY_ID, dayKey };
}

export function getJob(id: number): JobDef {
    return JOBS[Math.max(0, Math.min(JOBS.length - 1, id - 1))];
}
