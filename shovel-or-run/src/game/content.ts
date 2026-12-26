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
        effect: '+8 shovel reach per level',
        costs: [150, 400, 850],
    },
    {
        id: 'boots',
        icon: '🥾',
        name: 'Snow Boots',
        blurb: 'Walk faster, even through deep snow.',
        effect: '+10% walk speed per level',
        costs: [120, 320, 700],
    },
    {
        id: 'mittens',
        icon: '🧤',
        name: 'Cozy Mittens',
        blurb: 'Keeps your CLEAN combo alive for longer.',
        effect: '+0.35s combo window per level',
        costs: [100, 250, 600],
    },
    {
        id: 'cocoa',
        icon: '☕',
        name: 'Hot Cocoa',
        blurb: 'Warms you up with an extra heart per level.',
        effect: '+1 heart per level',
        costs: [200, 500],
    },
];

/* Monthly tuning helpers — single source of truth for scene + UI */
export function tuning(upgrades: Record<string, number>) {
    const lv = (id: UpgradeId) => upgrades[id] ?? 0;
    return {
        scoopRadius: 36 + 8 * lv('scoop'),
        walkSpeed: 300 * (1 + 0.1 * lv('boots')),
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

export interface JobDef {
    id: number;
    name: string;
    tagline: string;
    time: number;
    dws: string[];
    items: PlacedItem[];
    hazards: PlacedHazard[];
    snowballs?: { interval: number; speed: number };
    traffic: boolean;
    par: [number, number, number];
    hint: string;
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
}

const JOB_SPECS: JobSpec[] = [
    {
        name: 'Maple Street',
        tagline: 'A nice, normal street. Probably.',
        time: 70,
        dws: ['L0', 'R0', 'L1', 'R1'],
        items: ['duck', 'sock'],
        hazards: [],
        par: [650, 950, 1200],
        hint: 'Drag anywhere to walk — your shovel clears snow in front of you.',
    },
    {
        name: 'Birch Lane',
        tagline: 'Did that snow pile just blink?',
        time: 80,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2'],
        items: ['tuba', 'clock', 'frog'],
        hazards: ['mimic'],
        par: [800, 1150, 1450],
        hint: 'Big lumpy mounds are suspicious. Swing twice — or get ready to run!',
    },
    {
        name: 'Cocoa Court',
        tagline: 'Watch your step. Seriously.',
        time: 85,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2'],
        items: ['ice', 'ufo', 'hat'],
        hazards: ['mimic', 'sinkhole'],
        par: [950, 1400, 1750],
        hint: 'Some snow hides holes. Falling in costs your combo — not your day.',
    },
    {
        name: 'Pinewood Place',
        tagline: 'The piles are getting organised.',
        time: 85,
        dws: ['L0', 'R0', 'R1', 'L2', 'R2', 'L3'],
        items: ['cheese', 'bone', 'handheld'],
        hazards: ['mimic', 'mimic', 'sinkhole'],
        par: [1000, 1450, 1800],
        hint: 'When a mimic wakes up: run, or face it and BONK it with your shovel.',
    },
    {
        name: 'Frosty Fir Way',
        tagline: 'Something big is rolling down the road.',
        time: 95,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3'],
        items: ['disco', 'duck', 'teddy'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 5.5, speed: 230 },
        par: [1150, 1650, 2050],
        hint: 'Snowballs roll down the road. Portals fling you to a fresh driveway!',
    },
    {
        name: 'Snowbank Row',
        tagline: 'Honk honk. Coming through!',
        time: 95,
        dws: ['L0', 'R0', 'L1', 'R1', 'R2', 'L3', 'R3'],
        items: ['clock', 'ufo', 'cake'],
        hazards: ['mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        snowballs: { interval: 5.0, speed: 250 },
        traffic: true,
        par: [1200, 1700, 2100],
        hint: 'Watch for cars and rolling snowballs when you cross the road.',
    },
    {
        name: 'Icicle Alley',
        tagline: 'Every driveway has a secret.',
        time: 105,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['tuba', 'ice', 'hat', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'portal'],
        snowballs: { interval: 4.5, speed: 260 },
        traffic: true,
        par: [1350, 1900, 2400],
        hint: 'Keep the combo going: chain snowy cells and fresh driveways back-to-back.',
    },
    {
        name: "Yeti's End",
        tagline: 'The neighbours are… big. And fluffy.',
        time: 105,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['frog', 'cheese', 'bone', 'teddy'],
        hazards: ['mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal'],
        snowballs: { interval: 4.2, speed: 270 },
        traffic: true,
        par: [1400, 2000, 2500],
        hint: 'A whole street of secrets. Plan your route: top to bottom, house to house.',
    },
    {
        name: 'Blizzard Boulevard',
        tagline: "The snow isn't even pretending anymore.",
        time: 100,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['handheld', 'ufo', 'cake', 'disco'],
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.6, speed: 290 },
        traffic: true,
        par: [1450, 2050, 2550],
        hint: 'Eight driveways, four mimics, one deadline. Shovel smart — or run fast.',
    },
    {
        name: 'North Pole Close',
        tagline: 'The last street before the 25th. Good luck!',
        time: 95,
        dws: ['L0', 'R0', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3'],
        items: ['duck', 'tuba', 'clock', 'teddy', 'hat'],
        hazards: ['mimic', 'mimic', 'mimic', 'mimic', 'sinkhole', 'sinkhole', 'portal', 'portal'],
        snowballs: { interval: 3.2, speed: 310 },
        traffic: true,
        par: [1500, 2100, 2650],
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

function buildJob(spec: JobSpec, index: number): JobDef {
    const rng = mulberry32(1337 + index * 977);
    const used = new Set<string>();
    const busyByDw = new Map<string, Set<number>>();
    const takeCell = (dw: string): number | null => {
        const busy = busyByDw.get(dw) ?? new Set<number>();
        busyByDw.set(dw, busy);
        // Mimic mounds look best on an inner cell (not the very top row / bottom row edge) when possible
        const candidates = shuffle([...Array(CELLS_PER_DW).keys()], rng);
        for (const c of candidates) {
            if (!busy.has(c)) {
                busy.add(c);
                used.add(`${dw}:${c}`);
                return c;
            }
        }
        return null;
    };

    // Rotate the starting driveway so secrets spread across the street.
    const dwsA = shuffle(spec.dws, rng);
    const dwsB = shuffle(spec.dws, rng);
    const dwsC = shuffle(spec.dws, rng);

    const items: PlacedItem[] = spec.items.map((item, i) => {
        const dw = dwsA[i % dwsA.length];
        const cell = takeCell(dw)!;
        return { item, dw, cell };
    });

    const hazards: PlacedHazard[] = spec.hazards.map((type, i) => {
        const dw = (type === 'mimic' ? dwsB : dwsC)[i % spec.dws.length];
        // try a second driveway if this one is full
        let cell = takeCell(dw);
        if (cell === null) {
            for (const alt of spec.dws) {
                cell = takeCell(alt);
                if (cell !== null) return { type, dw: alt, cell };
            }
            cell = 0;
        }
        return { type, dw, cell };
    });

    return {
        id: index + 1,
        name: spec.name,
        tagline: spec.tagline,
        time: spec.time,
        dws: spec.dws.slice(),
        items,
        hazards,
        snowballs: spec.snowballs,
        traffic: !!spec.traffic,
        par: spec.par,
        hint: spec.hint,
    };
}

export const JOBS: JobDef[] = JOB_SPECS.map(buildJob);

export function getJob(id: number): JobDef {
    return JOBS[Math.max(0, Math.min(JOBS.length - 1, id - 1))];
}
