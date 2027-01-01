/**
 * The town: three areas of eight houses. Every street the player shovels is one
 * of these areas, so what they build here is what they see (and what wakes up)
 * during a job. Pure data and pure functions; no rendering, no storage.
 *
 * House index: 0-3 = left side top to bottom, 4-7 = right side (see scene.ts).
 */
import { JOBS, getDw } from './content.ts';
import type { SaveData } from './save.ts';

export interface AreaDef {
    name: string;
    /** first and last job id played here */
    first: number;
    last: number;
    /** stars + house levels needed here (plus the last job) to open the next area */
    need: number;
    /** price of house level 1, 2, 3 */
    costs: [number, number, number];
    /** extra coins per cleared driveway, per level of the house behind it */
    thanks: number;
}

export const AREAS: AreaDef[] = [
    { name: 'Snowy Village', first: 1, last: 4, need: 12, costs: [500, 1400, 3200], thanks: 10 },
    { name: 'Frostwood', first: 5, last: 7, need: 9, costs: [1500, 4000, 8000], thanks: 20 },
    { name: 'Crystal Heights', first: 8, last: 10, need: 0, costs: [3500, 9000, 18000], thanks: 40 },
];

export const HOUSES = 8;
export const MAX_LEVEL = 3;
export const PAINTS = 5;

export interface HouseSave {
    level: number;
    paint: number;
}

export function defaultHouses(): HouseSave[][] {
    return AREAS.map(() => Array.from({ length: HOUSES }, (_, i) => ({ level: 0, paint: defaultPaint(i) })));
}

export function defaultPaint(index: number): number {
    return ((index % 4) + (index < 4 ? 0 : 2)) % PAINTS;
}

export function areaOfJob(jobId: number): number {
    return Math.max(0, AREAS.findIndex((a) => jobId >= a.first && jobId <= a.last));
}

/** Index of the house behind a driveway ('L2' -> 2, 'R0' -> 4). */
export function houseOfDw(key: string): number {
    const dw = getDw(key);
    return (dw.side === 'L' ? 0 : 4) + dw.row;
}

export function areaOpen(save: SaveData, area: number): boolean {
    return save.unlocked >= AREAS[area].first;
}

/** Newest open area: where the daily street is held. */
export function newestArea(save: SaveData): number {
    return Math.max(0, AREAS.filter((_, i) => areaOpen(save, i)).length - 1);
}

export function houseLevels(save: SaveData, area: number): number {
    return save.houses[area].reduce((n, h) => n + h.level, 0);
}

/** The one progress number: every star and every house level counts as 1. */
export function townPoints(save: SaveData, area: number): number {
    let n = houseLevels(save, area);
    for (let id = AREAS[area].first; id <= AREAS[area].last; id++) n += save.stars[String(id)] ?? 0;
    return n;
}

/** Opens whatever jobs (and areas) the player has earned. Never closes any. */
export function syncUnlocks(save: SaveData): SaveData {
    let unlocked = save.unlocked;
    while (unlocked < JOBS.length && (save.stars[String(unlocked)] ?? 0) > 0) {
        const area = areaOfJob(unlocked);
        if (unlocked === AREAS[area].last && townPoints(save, area) < AREAS[area].need) break;
        unlocked++;
    }
    return unlocked === save.unlocked ? save : { ...save, unlocked };
}

/** Price of the next level, or null when the house is finished. */
export function houseCost(save: SaveData, area: number, index: number): number | null {
    const { level } = save.houses[area][index];
    return level >= MAX_LEVEL ? null : AREAS[area].costs[level];
}

export function canBuild(save: SaveData): boolean {
    return AREAS.some((_, a) => areaOpen(save, a) && save.houses[a].some((_h, i) => (houseCost(save, a, i) ?? Infinity) <= save.wallet));
}

/** A finer house is a bigger problem when it wakes up, and pays better. */
export function wakingHouse(level: number): { hp: number; size: number; reward: number } {
    return { hp: 3 + Math.max(0, level - 1), size: 1 + level * 0.06, reward: level * 150 };
}
