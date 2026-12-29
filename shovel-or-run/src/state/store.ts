/**
 * Tiny external store bridging game code (Pixi ticker, SDK callbacks, plain
 * modules) and React — no state-library dependency. Game code calls
 * store.patch(); React components subscribe with useStore(selector).
 *
 * Keep this store for UI-FACING state only (phase, HUD numbers, popups).
 * Per-frame simulation state stays inside the Pixi scene — patching the
 * store every frame re-renders React every frame.
 */
import { useSyncExternalStore } from 'react';
import { DAILY_ID, UPGRADES, type UpgradeId } from '../game/content.ts';
import { writeSave, type SaveData } from '../game/save.ts';
import { sceneHandle } from '../game/bridge.ts';
import { sfx } from '../game/audio.ts';
import { track } from '../game/telemetry.ts';

export type Phase = 'loading' | 'menu' | 'playing';
export type Overlay = 'none' | 'paused' | 'complete' | 'failed' | 'journal' | 'shop';

export interface JobResult {
    jobId: number;
    jobName: string;
    tagline: string;
    success: boolean;
    reason: 'clear' | 'time' | 'hearts';
    /** tips earned while shovelling (cells, combos, driveways, items, bonks) */
    tips: number;
    /** speed bonus for leftover time (0 on failure) */
    clearBonus: number;
    total: number;
    timeLeft: number;
    elapsed: number;
    stars: number;
    prevStars: number;
    heartsLeft: number;
    foundThisRun: string[];
    foundNew: string[];
    par: [number, number, number];
    nextJobId: number | null;
    newUnlocked: boolean;
    best: number;
    isNewBest: boolean;
    jobCount: number;
    nextJobName: string | null;
    /** what landed the final hit, when reason === 'hearts' */
    lastHit: HitReason | null;
    /** did a house wake up, and did the player win? */
    house: 'none' | 'chased' | 'bonked';
    /** Daily Mystery Street extras (null on regular jobs) */
    daily: { streak: number; streakBonus: number } | null;
}

export type HitReason = 'chomp' | 'ball' | 'car' | 'house';

export interface Toast {
    id: number;
    emoji: string;
    text: string;
    sub?: string;
    kind: 'item' | 'info' | 'warn' | 'combo' | 'bonk';
}

export interface NewItemCard {
    id: string;
    emoji: string;
    name: string;
    blurb: string;
}

export interface AppState {
    /** 'loading' → 'menu' ⇄ 'playing' (boot goes straight to 'playing') */
    phase: Phase;
    /** 0..1 progress of the critical-asset warm during 'loading' */
    loadProgress: number;
    /** Set by the host's onPause/onResume lifecycle hooks */
    paused: boolean;
    /** Modal overlay drawn above the HUD; any non-'none' value freezes the sim */
    overlay: Overlay;
    /** Where closeOverlay() returns to */
    overlayReturn: Overlay;
    /** Bumped every time a run starts (lets React reset per-run timers) */
    runSeq: number;

    /* ---- run state (mirrored by the scene on discrete events) ---- */
    jobId: number;
    jobName: string;
    jobTagline: string;
    hint: string;
    timeLeft: number;
    drivewaysCleared: number;
    drivewaysTotal: number;
    combo: number;
    hearts: number;
    maxHearts: number;
    tips: number;
    foundThisRun: number;
    toast: Toast | null;
    newItem: NewItemCard | null;
    result: JobResult | null;
    /** bumped once a daily score submission settles, so the board refetches */
    boardSeq: number;

    /* ---- persistent save ---- */
    save: SaveData;
}

const listeners = new Set<() => void>();

let state: AppState = {
    phase: 'loading',
    loadProgress: 0,
    paused: false,
    overlay: 'none',
    overlayReturn: 'none',
    runSeq: 0,
    jobId: 1,
    jobName: '',
    jobTagline: '',
    hint: '',
    timeLeft: 0,
    drivewaysCleared: 0,
    drivewaysTotal: 0,
    combo: 0,
    hearts: 3,
    maxHearts: 3,
    tips: 0,
    foundThisRun: 0,
    toast: null,
    newItem: null,
    result: null,
    boardSeq: 0,
    save: null as unknown as SaveData,
};

let toastSeq = 0;

export const store = {
    /** Read the current state (from game code; in React use useStore). */
    get: (): AppState => state,
    /** Shallow-merge a partial update and notify React subscribers. */
    patch(partial: Partial<AppState>): void {
        state = { ...state, ...partial };
        for (const l of listeners) l();
    },
    subscribe(l: () => void): () => void {
        listeners.add(l);
        return () => listeners.delete(l);
    },
};

/**
 * React hook. IMPORTANT: the selector must return a primitive or a stable
 * reference (e.g. s => s.phase). Returning a fresh object/array each call
 * makes React re-render forever.
 */
export function useStore<T = AppState>(
    selector: (s: AppState) => T = (s) => s as unknown as T
): T {
    return useSyncExternalStore(store.subscribe, () => selector(state));
}

/* ------------------------------------------------------------------ */
/* Overlays + toasts (discrete UI events)                              */
/* ------------------------------------------------------------------ */

export function setOverlay(o: Overlay): void {
    store.patch({ overlay: o, overlayReturn: 'none' });
}

export function openOverlay(o: Overlay): void {
    const cur = state.overlay;
    if (cur === o) return;
    store.patch({ overlayReturn: cur, overlay: o });
}

export function closeOverlay(): void {
    const back = state.overlayReturn;
    store.patch({ overlay: back, overlayReturn: 'none' });
}

export function dismissNewItem(): void {
    if (state.newItem) store.patch({ newItem: null });
}

export function pushToast(emoji: string, text: string, sub: string | undefined, kind: Toast['kind']): void {
    toastSeq += 1;
    store.patch({ toast: { id: toastSeq, emoji, text, sub, kind } });
}

/* ------------------------------------------------------------------ */
/* Persistence-backed actions                                          */
/* ------------------------------------------------------------------ */

function commitSave(next: SaveData): void {
    writeSave(next);
    store.patch({ save: next });
}

/** Start (or retry) a job. From the menu this mounts the game; in-game it resets the scene. */
export function playJob(jobId: number): void {
    const s = state;
    if (jobId !== DAILY_ID && s.save.currentJob !== jobId) {
        commitSave({ ...s.save, currentJob: jobId });
    }
    store.patch({ jobId, result: null, overlay: 'none', overlayReturn: 'none', newItem: null, toast: null });
    if (s.phase === 'playing') {
        sceneHandle()?.startJob(jobId);
    } else {
        sfx.unlock();
        store.patch({ phase: 'playing' });
    }
}

export function goMenu(): void {
    store.patch({ phase: 'menu', overlay: 'none', overlayReturn: 'none', result: null, newItem: null, toast: null });
}

export function toggleSound(): void {
    const next = { ...state.save, soundOn: !state.save.soundOn };
    sfx.setMuted(!next.soundOn);
    if (next.soundOn) {
        sfx.unlock();
        sfx.click();
    }
    commitSave(next);
}

export function buyUpgrade(id: UpgradeId): boolean {
    const save = state.save;
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return false;
    const lv = save.upgrades[id] ?? 0;
    if (lv >= def.costs.length) return false;
    const cost = def.costs[lv];
    if (save.wallet < cost) return false;
    const next: SaveData = {
        ...save,
        wallet: save.wallet - cost,
        upgrades: { ...save.upgrades, [id]: lv + 1 },
    };
    commitSave(next);
    sfx.unlock();
    sfx.upgrade();
    track('upgrade_bought', { upgrade: id, level: lv + 1, cost });
    return true;
}
