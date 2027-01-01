/**
 * Persistent save for "Shovel or Run!".
 * Uses the RUN appStorage (cloud-synced per player) and silently degrades to
 * local dev storage / in-memory when the host is unavailable.
 */
import RundotGameAPI from '@series-inc/rundot-game-sdk/api';
import { JOBS, ITEMS } from './content.ts';
import { MAX_LEVEL, PAINTS, defaultHouses, type HouseSave } from './town.ts';

const KEY = 'shovel-or-run-save-v1';

export interface SaveData {
    v: number;
    wallet: number;
    /** Highest unlocked job id (1-based) */
    unlocked: number;
    /** Last job the player was on / should continue with */
    currentJob: number;
    /** jobId -> stars (0..3) */
    stars: Record<string, number>;
    /** jobId -> best tips earned in one run */
    best: Record<string, number>;
    /** discovered item ids */
    found: string[];
    /** upgradeId -> level */
    upgrades: Record<string, number>;
    soundOn: boolean;
    /** lifetime tips earned */
    totalTips: number;
    runs: number;
    /** jobs completed count */
    jobsDone: number;
    /** Daily Mystery Street progress */
    daily: DailySave;
    /** [area][plot], see town.ts. Missing in saves from before v0.2: starts unbuilt. */
    houses: HouseSave[][];
}

export interface DailySave {
    /** UTC day last cleared ('' = never) */
    last: string;
    /** consecutive days cleared, ending at `last` */
    streak: number;
    /** UTC day `best` belongs to */
    bestDay: string;
    best: number;
}

export function defaultSave(): SaveData {
    return {
        v: 1,
        wallet: 0,
        unlocked: 1,
        currentJob: 1,
        stars: {},
        best: {},
        found: [],
        upgrades: {},
        soundOn: true,
        totalTips: 0,
        runs: 0,
        jobsDone: 0,
        daily: { last: '', streak: 0, bestDay: '', best: 0 },
        houses: defaultHouses(),
    };
}

function sanitize(raw: unknown): SaveData {
    const base = defaultSave();
    if (!raw || typeof raw !== 'object') return base;
    const r = raw as Partial<SaveData>;
    const num = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : d);
    const found = Array.isArray(r.found) ? r.found.filter((id): id is string => ITEMS.some((i) => i.id === id)) : [];
    const stars: Record<string, number> = {};
    const best: Record<string, number> = {};
    if (r.stars && typeof r.stars === 'object') {
        for (const j of JOBS) {
            const s = Math.floor(num((r.stars as Record<string, number>)[String(j.id)], 0));
            if (s > 0) stars[String(j.id)] = Math.min(3, s);
        }
    }
    if (r.best && typeof r.best === 'object') {
        for (const j of JOBS) {
            const b = num((r.best as Record<string, number>)[String(j.id)], 0);
            if (b > 0) best[String(j.id)] = b;
        }
    }
    const upgrades: Record<string, number> = {};
    if (r.upgrades && typeof r.upgrades === 'object') {
        for (const k of Object.keys(r.upgrades)) {
            upgrades[k] = Math.min(5, Math.floor(num((r.upgrades as Record<string, number>)[k], 0)));
        }
    }
    const houses = defaultHouses();
    const rawHouses: unknown = r.houses;
    if (Array.isArray(rawHouses)) {
        for (const [a, row] of houses.entries()) {
            for (const [i, h] of row.entries()) {
                const was = (rawHouses[a] as unknown[] | undefined)?.[i] as Partial<HouseSave> | null | undefined;
                h.level = Math.min(MAX_LEVEL, Math.floor(num(was?.level, 0)));
                h.paint = Math.floor(num(was?.paint, h.paint)) % PAINTS;
            }
        }
    }
    const d: Partial<DailySave> = r.daily && typeof r.daily === 'object' ? r.daily : {};
    const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
    return {
        v: 1,
        wallet: num(r.wallet, 0),
        unlocked: Math.max(1, Math.min(JOBS.length, Math.floor(num(r.unlocked, 1)))),
        currentJob: Math.max(1, Math.min(JOBS.length, Math.floor(num(r.currentJob, 1)))),
        stars,
        best,
        found: Array.from(new Set(found)),
        upgrades,
        soundOn: r.soundOn !== false,
        totalTips: num(r.totalTips, 0),
        runs: Math.floor(num(r.runs, 0)),
        jobsDone: Math.floor(num(r.jobsDone, 0)),
        daily: { last: day(d.last), streak: Math.floor(num(d.streak, 0)), bestDay: day(d.bestDay), best: num(d.best, 0) },
        houses,
    };
}

/* Local dev fallback only: inside the RUN host these calls throw (opaque
   origin) and are caught; appStorage above is always tried first. The inline
   markers tell the RUN build plugin this is intentional plain-browser support. */
function localRead(): string | null {
    try {
        // @rundot-ignore-storage
        return window.localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

function localWrite(value: string) {
    try {
        // @rundot-ignore-storage
        window.localStorage.setItem(KEY, value);
    } catch {
        /* storage unavailable (sandboxed iframe without host) — keep in memory */
    }
}

/** Load the save. Never throws; returns defaults on first launch. */
export async function loadSave(): Promise<SaveData> {
    let raw: string | null = null;
    try {
        raw = await RundotGameAPI.appStorage.getItem(KEY);
    } catch {
        raw = localRead();
    }
    if (!raw) return defaultSave();
    try {
        return sanitize(JSON.parse(raw));
    } catch {
        return defaultSave();
    }
}

let pendingWrite: ReturnType<typeof setTimeout> | null = null;
let queued: SaveData | null = null;

async function flushNow() {
    const data = queued;
    queued = null;
    if (!data) return;
    const value = JSON.stringify(data);
    try {
        await RundotGameAPI.appStorage.setItem(KEY, value);
        return;
    } catch {
        localWrite(value);
    }
}

/**
 * Queue a save write. Coalesces bursts (combo of events) into one write.
 * Never throws and never blocks gameplay.
 */
export function writeSave(data: SaveData): void {
    queued = data;
    if (pendingWrite) return;
    pendingWrite = setTimeout(() => {
        pendingWrite = null;
        void flushNow();
    }, 350);
}

/** Immediate best-effort flush for lifecycle handlers (onPause/onSleep/onQuit). */
export function flushSaveNow(data: SaveData): void {
    queued = data;
    if (pendingWrite) {
        clearTimeout(pendingWrite);
        pendingWrite = null;
    }
    void flushNow();
}
