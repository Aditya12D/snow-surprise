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
    name: string;
    blurb: string;
}

export const ITEMS: ItemDef[] = [
    { id: 'duck', name: 'Rubber Duck', blurb: 'Still squeaks.' },
    { id: 'sock', name: 'Lost Sock', blurb: 'Left foot only.' },
    { id: 'tuba', name: 'Buried Tuba', blurb: 'Full of snow.' },
    { id: 'clock', name: 'Alarm Clock', blurb: 'Set for 6 AM.' },
    { id: 'frog', name: 'Frozen Frog', blurb: 'Thawed out fine.' },
    { id: 'ice', name: 'Mystery Ice Cube', blurb: 'Something is inside.' },
    { id: 'ufo', name: 'Tiny UFO', blurb: 'Double-parked.' },
    { id: 'hat', name: 'Fancy Hat', blurb: 'Too small for a snowman.' },
    { id: 'cheese', name: 'Cheese Wheel', blurb: 'Aged two winters.' },
    { id: 'bone', name: 'Dino Bone', blurb: 'The dog wants it back.' },
    { id: 'handheld', name: 'Frozen Handheld', blurb: 'Two bars left.' },
    { id: 'disco', name: 'Disco Ball', blurb: 'Still spins.' },
    { id: 'teddy', name: 'Snow Teddy', blurb: 'Needs a wash.' },
    { id: 'cake', name: 'Birthday Cake', blurb: 'The candle was lit.' },
    { id: 'doorbell', name: 'Angry Doorbell', blurb: 'Came off a house.' },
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
    name: string;
    costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
    {
        id: 'scoop',
        name: 'Wider shovel',
        costs: [1200, 3500, 9000],
    },
    {
        id: 'boots',
        name: 'Faster boots',
        costs: [1000, 3000, 7500],
    },
    {
        id: 'mittens',
        name: 'Longer combos',
        costs: [800, 2500, 6000],
    },
    {
        id: 'cocoa',
        name: 'Extra heart',
        costs: [1800, 5500],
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

export type HazardType = 'mimic' | 'sinkhole' | 'portal' | 'goblin' | 'gift';

/** Short power-ups found in buried gifts. `time` is in seconds of play. */
export const POWERS = {
    super: { name: 'Super shovel', time: 8 },
    double: { name: 'Double coins', time: 10 },
    shield: { name: 'Shield', time: 12 },
} as const;
export type PowerId = keyof typeof POWERS;
const POWER_IDS = Object.keys(POWERS) as PowerId[];

export interface PlacedItem {
    item: string;
    dw: string;
    cell: number;
}
export interface PlacedHazard {
    type: HazardType;
    dw: string;
    cell: number;
    /** gifts: what is inside */
    power?: PowerId;
    /** mimics: the rare golden kind */
    gold?: boolean;
}

/** What one snowfall buries. */
export interface Wave {
    items: PlacedItem[];
    hazards: PlacedHazard[];
}

export interface JobDef {
    id: number;
    name: string;
    time: number;
    dws: string[];
    /** One entry per snowfall: clear the street and the next one buries it again. */
    waves: Wave[];
    snowballs?: { interval: number; speed: number };
    traffic: boolean;
    par: [number, number, number];
    /** After this many driveways are cleared, that driveway's HOUSE wakes up (0 = never). */
    houseAt: number;
    /** Slower, kinder mimics (first job only). */
    gentle: boolean;
    /** Set on the Daily Mystery Street: the UTC day it belongs to. */
    dayKey: string | null;
}

interface JobSpec {
    name: string;
    time: number;
    dws: string[];
    items: string[];
    hazards: HazardType[];
    snowballs?: { interval: number; speed: number };
    traffic?: boolean;
    par: [number, number, number];
    /** Snowfalls (default 1). Surprises build up to the full `hazards` list by the last one. */
    waves?: number;
    /** Driveway of the LAST snowfall whose house wakes up. */
    houseAt?: number;
    gentle?: boolean;
    /** Buried gifts and goblins per run (replays vary a little) */
    gifts?: number;
    goblins?: number;
    /** A golden mimic on the first visit; on replays it is down to luck. */
    gold?: boolean;
    /** What the first gift holds on the first visit */
    power?: PowerId;
    /** Hand-placed hazards for the first visit (replays are shuffled). */
    placed?: PlacedHazard[];
}

const JOB_SPECS: JobSpec[] = [
    {
        name: 'Maple Street',
        time: 60,
        dws: ['L0', 'R0', 'L1', 'R1'],
        items: ['duck', 'sock'],
        hazards: ['mimic'],
        // On the very first driveway: the hook has to land within seconds.
        placed: [{ type: 'mimic', dw: 'L0', cell: 1 }],
        gentle: true,
        houseAt: 4,
        par: [700, 1200, 1800],
    },
    {
        name: 'Birch Lane',
        time: 55,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2'],
        gifts: 1,
        power: 'super',
        items: ['tuba', 'clock', 'frog'],
        hazards: ['mimic'],
        par: [800, 1300, 1950],
    },
    {
        name: 'Cocoa Court',
        waves: 2,
        time: 85,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2'],
        gifts: 1,
        power: 'double',
        items: ['ice', 'ufo', 'hat'],
        hazards: ['mimic', 'sinkhole'],
        par: [1800, 3000, 4500],
    },
    {
        name: 'Pinewood Place',
        waves: 2,
        time: 85,
        dws: ['L0', 'R0', 'R1', 'L2', 'R2', 'L3'],
        gifts: 1,
        power: 'shield',
        items: ['cheese', 'bone', 'handheld'],
        hazards: ['mimic', 'mimic', 'sinkhole'],
        houseAt: 3,
        par: [2000, 3500, 5200],
    },
    {
        name: 'Frosty Fir Way',
        waves: 2,
        time: 90,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3'],
        gifts: 1,
        goblins: 1,
        items: ['disco', 'duck', 'teddy'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 5.5, speed: 230 },
        par: [2000, 3400, 5000],
    },
    {
        name: 'Snowbank Row',
        waves: 2,
        time: 90,
        dws: ['L0', 'R0', 'L1', 'R1', 'R2', 'L3', 'R3'],
        gifts: 2,
        goblins: 1,
        gold: true,
        items: ['clock', 'ufo', 'cake'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        houseAt: 4,
        snowballs: { interval: 5.0, speed: 250 },
        traffic: true,
        par: [2000, 3400, 5000],
    },
    {
        name: 'Icicle Alley',
        waves: 3,
        time: 125,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        gifts: 2,
        goblins: 1,
        items: ['tuba', 'ice', 'hat', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 4.5, speed: 260 },
        traffic: true,
        par: [3500, 6000, 9000],
    },
    {
        name: "Yeti's End",
        waves: 3,
        time: 125,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        gifts: 2,
        goblins: 2,
        items: ['frog', 'cheese', 'bone', 'teddy'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        houseAt: 3,
        snowballs: { interval: 4.2, speed: 270 },
        traffic: true,
        par: [3500, 6200, 9400],
    },
    {
        name: 'Blizzard Boulevard',
        waves: 3,
        time: 120,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        gifts: 2,
        goblins: 2,
        items: ['handheld', 'ufo', 'cake', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.6, speed: 290 },
        traffic: true,
        par: [3600, 6200, 9400],
    },
    {
        name: 'North Pole Close',
        waves: 3,
        time: 120,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        gifts: 2,
        goblins: 2,
        items: ['duck', 'tuba', 'clock', 'teddy', 'hat'],
        houseAt: 5,
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.2, speed: 310 },
        traffic: true,
        par: [3800, 6600, 10000],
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
    addSurprises(waves, spec, index, shuffled, rng);
    const n = spec.dws.length;
    // Replays move the waking house too (never the very first driveway).
    const at = shuffled && index > 0 ? 2 + Math.floor(rng() * (n - 1)) : (spec.houseAt ?? 0);
    return {
        id: index + 1,
        name: spec.name,
        time: spec.time,
        dws: spec.dws.slice(),
        waves,
        snowballs: spec.snowballs,
        traffic: !!spec.traffic,
        par: spec.par,
        houseAt: spec.houseAt ? (count - 1) * n + at : 0,
        gentle: !!spec.gentle,
        dayKey: null,
    };
}

/** Chance of a golden mimic on a replay, by job. */
function goldOdds(index: number): number {
    return index < 2 ? 0 : index < 4 ? 0.1 : index < 7 ? 0.18 : 0.25;
}

/** Buries gifts and goblins in free cells, and turns the odd mimic golden. Seeded like the rest. */
function addSurprises(waves: Wave[], spec: JobSpec, index: number, shuffled: boolean, rng: () => number): void {
    const bury = (w: number, type: 'gift' | 'goblin', power?: PowerId) => {
        const wave = waves[w % waves.length];
        const taken = new Set([...wave.items, ...wave.hazards].map((p) => `${p.dw}:${p.cell}`));
        const free = spec.dws.flatMap((dw) => [...Array(CELLS_PER_DW).keys()].filter((c) => !taken.has(`${dw}:${c}`)).map((cell) => ({ dw, cell })));
        wave.hazards.push({ type, ...free[Math.floor(rng() * free.length)], ...(power ? { power } : {}) });
    };
    for (let i = 0; i < (spec.gifts ?? 0); i++) {
        const any = POWER_IDS[Math.floor(rng() * POWER_IDS.length)];
        bury(i, 'gift', !shuffled && i === 0 && spec.power ? spec.power : any);
    }
    let goblins = spec.goblins ?? 0;
    if (shuffled) goblins = goblins > 0 ? goblins - (rng() < 0.25 ? 1 : 0) : index >= 2 && rng() < 0.25 ? 1 : 0;
    for (let i = 0; i < goblins; i++) bury(i + 1, 'goblin');

    if (shuffled ? rng() < goldOdds(index) : spec.gold) {
        const mimics = waves[waves.length - 1].hazards.filter((h) => h.type === 'mimic');
        if (mimics.length > 0) mimics[Math.floor(rng() * mimics.length)].gold = true;
    }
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
    hazards: HazardType[];
    snowballs?: { interval: number; speed: number };
    traffic?: boolean;
}

const TWISTS: Twist[] = [
    {
        // Mimic Madness
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'mimic'],
    },
    {
        // Snowball Storm
        hazards: ['mimic', 'mimic', 'portal'],
        snowballs: { interval: 2.4, speed: 260 },
    },
    {
        // Rush Hour
        hazards: ['mimic', 'mimic', 'sinkhole'],
        traffic: true,
    },
    {
        // Swiss Cheese Street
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
        time: 80,
        dws: shuffle(ALL_DWS.map((d) => d.key), rng).slice(0, 6).sort((a, b) => getDw(a).row - getDw(b).row),
        items: shuffle(ITEMS.filter((i) => i.id !== 'doorbell').map((i) => i.id), rng).slice(0, 4),
        hazards: twist.hazards,
        snowballs: twist.snowballs,
        traffic: twist.traffic,
        par: [1800, 3000, 4800],
        gifts: 1,
        goblins: 1,
        waves: 2,
        houseAt: 3,
    };
    return { ...buildJob(spec, 4, dayNo * 104729 + 7), id: DAILY_ID, dayKey };
}

export function getJob(id: number): JobDef {
    return JOBS[Math.max(0, Math.min(JOBS.length - 1, id - 1))];
}

/** Tip multiplier for the current combo. */
export function multiplier(combo: number): number {
    return combo >= 60 ? 5 : combo >= 35 ? 4 : combo >= 15 ? 3 : combo >= 5 ? 2 : 1;
}
