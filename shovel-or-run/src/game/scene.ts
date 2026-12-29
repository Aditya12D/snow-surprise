/**
 * "Shovel or Run!" — the game scene.
 *
 * A cozy top-down snow-clearing job that slowly goes wrong: clear every snowy
 * cell on the street's driveways before the clock runs out, chain combos, dig
 * up weird things for the journal, and deal with what the snow was hiding
 * (mimics, sinkholes, portals, rolling snowballs and the occasional car).
 *
 * Everything here is in DESIGN UNITS (720 x 1280 world, centred vertically in
 * the stage). React only sees store patches emitted on discrete events.
 */
import { Container, Graphics, Text, type Application, type Ticker } from 'pixi.js';
import type { Stage } from './stage.ts';
import {
    CELL_COLS,
    CELL_ROWS,
    CELLS_PER_DW,
    DAILY_ID,
    DRIVE_H,
    DRIVE_W,
    HOUSE_H,
    HOUSE_W,
    HOUSE_X,
    JOBS,
    ROAD,
    ROW_Y,
    cellCenter,
    dailyJob,
    getDw,
    getJob,
    itemById,
    previousDay,
    shuffledJob,
    tuning,
    type DwRect,
    type JobDef,
} from './content.ts';
import { store, pushToast, setOverlay, closeOverlay, type HitReason, type JobResult, type Toast } from '../state/store.ts';
import { setSceneHandle } from './bridge.ts';
import { sfx } from './audio.ts';
import { writeSave, type SaveData } from './save.ts';
import { track, funnel, submitScore } from './telemetry.ts';
import { buzz, today } from './host.ts';
import {
    CAR_COLORS,
    EMOJI_FONT,
    GAME_FONT,
    INK,
    MINT,
    ROOFS,
    drawHouseFace,
    drawMimicFace,
    makeCar,
    makeDrift,
    makeHouse,
    makeHouseMimic,
    makeMimic,
    makePine,
    makePlayer,
    makeSnowman,
    makeSnowTile,
    type HouseMimicArt,
    type MimicArt,
    type PlayerArt,
} from './art.ts';

/** The scene contract: every createXxxScene(app, stage) returns one of these. */
export interface Scene {
    destroy(): void;
}

type Tuning = ReturnType<typeof tuning>;
type MimicState = 'hidden' | 'waking' | 'chasing' | 'cooling' | 'gone';
type ToastKind = Toast['kind'];
type RunPhase = 'intro' | 'playing' | 'clearing' | 'done';
type HazardKind = 'mimic' | 'sinkhole' | 'portal';

const WORLD_W = 720;
const WORLD_H = 1280;
const X_MIN = 26;
const X_MAX = 694;
const Y_MIN = 150;
const Y_MAX = 1262;
const PLAYER_R = 16;
const CLEAR_POP = 0.18;
/** Pushing snow is work: walk speed factor while the shovel is biting. */
const DIG_DRAG = 0.5;
const DIG_DRAG_TIME = 0.16;

const HOUSE_RECTS: { x: number; y: number; w: number; h: number }[] = (() => {
    const out: { x: number; y: number; w: number; h: number }[] = [];
    for (const side of ['L', 'R'] as const) {
        for (let row = 0; row < 4; row++) {
            out.push({ x: HOUSE_X[side], y: ROW_Y[row] - HOUSE_H / 2, w: HOUSE_W, h: HOUSE_H });
        }
    }
    return out;
})();

function clamp(v: number, a: number, b: number): number {
    return v < a ? a : v > b ? b : v;
}

function houseRoof(index: number): (typeof ROOFS)[number] {
    const row = index % 4;
    return ROOFS[(row + (index < 4 ? 0 : 2)) % ROOFS.length];
}

/** `skip` is the index of a house that has walked off its plot (-1 = none). */
function collideHouses(px: number, py: number, r: number, skip: number): { x: number; y: number } {
    let x = px;
    let y = py;
    for (let i = 0; i < HOUSE_RECTS.length; i++) {
        if (i === skip) continue;
        const h = HOUSE_RECTS[i];
        const minX = h.x - r;
        const maxX = h.x + h.w + r;
        const minY = h.y - r;
        const maxY = h.y + h.h + r;
        if (x > minX && x < maxX && y > minY && y < maxY) {
            const dxl = x - minX;
            const dxr = maxX - x;
            const dyt = y - minY;
            const dyb = maxY - y;
            const m = Math.min(dxl, dxr, dyt, dyb);
            if (m === dxl) x = minX;
            else if (m === dxr) x = maxX;
            else if (m === dyt) y = minY;
            else y = maxY;
        }
    }
    return { x, y };
}

function easeOutBack(t: number): number {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const k = t - 1;
    return 1 + c3 * k * k * k + c1 * k * k;
}

/** Combo → tip multiplier: 2x at 5, 3x at 15, 4x at 35, 5x at 60. Top tips need an unbroken street. */
function multiplier(combo: number): number {
    return combo >= 60 ? 5 : combo >= 35 ? 4 : combo >= 15 ? 3 : combo >= 5 ? 2 : 1;
}

function multColor(mult: number): number {
    if (mult <= 1) return 0xffffff;
    if (mult === 2) return MINT;
    if (mult === 3) return 0xffd76a;
    if (mult === 4) return 0xffb23e;
    return 0xff8a5c;
}

function clearContainer(c: Container): void {
    const kids = c.removeChildren();
    for (const k of kids) k.destroy({ children: true });
}

/* ------------------------------------------------------------------ */
/* Runtime data shapes (plain objects, no Pixi state inside)           */
/* ------------------------------------------------------------------ */

interface DwState {
    rect: DwRect;
    remaining: number;
    cells: CellState[];
    badge: Container | null;
    badgeT: number;
    done: boolean;
}

interface CellState {
    dw: DwState;
    idx: number;
    x: number;
    y: number;
    cleared: boolean;
    snow: Graphics;
    popT: number;
    /** >0 while the tile is still falling into place */
    fallT: number;
    itemId: string | null;
    hazard: HazardKind | null;
    mimic: Mimic | null;
}

interface Mimic {
    root: Container;
    art: MimicArt;
    x: number;
    y: number;
    state: MimicState;
    t: number;
    hitCd: number;
    wob: number;
    cell: CellState | null;
}

/** A house that woke up when its driveway was cleared. */
interface BigHouse {
    art: HouseMimicArt;
    index: number;
    homeX: number;
    homeY: number;
    x: number;
    y: number;
    /** dizzy/home are harmless; the job may finish once we get there */
    state: 'rumble' | 'chase' | 'stun' | 'dizzy' | 'home';
    t: number;
    /** seconds of chasing left before it gives up */
    stamina: number;
    hp: number;
    hitCd: number;
    hop: number;
}

interface Pickup {
    c: Container;
    x: number;
    y: number;
    itemId: string;
    t: number;
    phase: 0 | 1;
}

interface Portal {
    root: Container;
    x: number;
    y: number;
    key: string;
}

interface Snowball {
    root: Container;
    x: number;
    y: number;
    vy: number;
    phase: number;
}

interface Car {
    root: Container;
    x: number;
    y: number;
    vy: number;
    lane: number;
}

interface Particle {
    g: Graphics;
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    ttl: number;
    size: number;
    baseAlpha: number;
    active: boolean;
}

interface Float {
    node: Text;
    x: number;
    y: number;
    age: number;
    ttl: number;
}

interface ToastMsg {
    emoji: string;
    text: string;
    sub: string | undefined;
    kind: ToastKind;
}

/* ------------------------------------------------------------------ */
/* Scene factory                                                       */
/* ------------------------------------------------------------------ */

export function createGameScene(app: Application, stage: Stage): Scene {
    let disposed = false;

    /* ---------------- display tree ---------------- */
    const bgLayer = new Graphics();
    stage.root.addChild(bgLayer);

    const world = new Container();
    stage.root.addChild(world);

    const groundLayer = new Container();
    const jobLayer = new Container();
    const staticLayer = new Container();
    const snowLayer = new Container();
    const groundFxLayer = new Container();
    const pickupLayer = new Container();
    const carLayer = new Container();
    const ballLayer = new Container();
    const mimicLayer = new Container();
    const bigLayer = new Container();
    const flakeLayer = new Container();
    const playerLayer = new Container();
    const partLayer = new Container();
    const floatLayer = new Container();
    const bannerLayer = new Container();
    world.addChild(
        groundLayer,
        jobLayer,
        staticLayer,
        snowLayer,
        groundFxLayer,
        pickupLayer,
        carLayer,
        ballLayer,
        mimicLayer,
        bigLayer,
        playerLayer,
        partLayer,
        flakeLayer,
        floatLayer,
        bannerLayer
    );

    /* ---------------- persistent art ---------------- */
    const playerArt: PlayerArt = makePlayer();
    playerLayer.addChild(playerArt.root);
    const comboBar = new Graphics();
    comboBar.visible = false;
    playerLayer.addChild(comboBar);

    /* ---------------- particle pool ---------------- */
    const particles: Particle[] = [];
    for (let i = 0; i < 150; i++) {
        const g = new Graphics().circle(0, 0, 1).fill(0xffffff);
        g.visible = false;
        partLayer.addChild(g);
        particles.push({ g, x: 0, y: 0, vx: 0, vy: 0, life: 0, ttl: 1, size: 5, baseAlpha: 1, active: false });
    }

    /* ---------------- falling snow ---------------- */
    const flakes = Array.from({ length: 34 }, () => {
        const r = 2 + Math.random() * 3.5;
        const g = new Graphics().circle(0, 0, r).fill(0xffffff);
        g.alpha = 0.45 + Math.random() * 0.4;
        g.position.set(Math.random() * WORLD_W, -160 + Math.random() * (WORLD_H + 320));
        flakeLayer.addChild(g);
        return { g, vy: 34 + r * 14, sway: Math.random() * 6 };
    });

    /* ---------------- state ---------------- */
    let job: JobDef = JOBS[0];
    let runPhase: RunPhase = 'intro';
    let introT = 0;
    let clearDelay = 0;
    let timeLeft = 0;
    let lastSec = -1;
    let tips = 0;
    let combo = 0;
    let comboT = 0;
    let bestCombo = 0;
    let hearts = 3;
    let maxHearts = 3;
    let clearedCount = 0;
    let totalDws = 0;
    let invuln = 0;
    let shake = 0;
    let clock = 0;
    let movingT = 0;
    let sweepT = 0;
    let portalCd = 0;
    let stepT = 0;
    let ballT = 0;
    let carT = 0;
    let sinkT = 0;
    let sinkDest = { x: 0, y: 0 };
    let worldOffsetY = 0;
    let flip = 1;
    /** seconds of slow motion left (big impacts) */
    let slowT = 0;
    let wave = 0;
    /** heavy snowfall between waves */
    let gustT = 0;
    /** time left of digging drag */
    let digT = 0;
    /** camera zoom 0..1, eased toward 1 while a house wakes up */
    let zoom = 0;
    let zoomX = 0;
    let zoomY = 0;
    let big: BigHouse | null = null;
    let houseOutcome: JobResult['house'] = 'none';
    let lastHit: HitReason | null = null;
    const staticHouses: Container[] = [];

    const facing = { x: 0, y: 1 };
    const player = { x: 360, y: 400, moving: false };
    let ptrActive = false;
    let ptrX = 0;
    let ptrY = 0;
    let ptrId = -1;
    const keys = new Set<string>();

    let dwStates = new Map<string, DwState>();
    let cells: CellState[] = [];
    let mimics: Mimic[] = [];
    let pickups: Pickup[] = [];
    let portals: Portal[] = [];
    let balls: Snowball[] = [];
    let cars: Car[] = [];
    const floats: Float[] = [];

    let foundRun: string[] = [];
    let newRun: string[] = [];

    let bannerC: Container | null = null;
    let bannerT = 0;
    const toastQueue: ToastMsg[] = [];
    let toastGap = 0;

    /* ---------------- static world ---------------- */
    buildStaticWorld();

    function buildStaticWorld(): void {
        // background that fills the letterbox margins on tall phones
        bgLayer.rect(0, -900, WORLD_W, WORLD_H + 1800).fill(0xdcebf7);
        bgLayer.rect(0, -900, WORLD_W, 900).fill(0xe8f3fb);
        bgLayer.rect(0, WORLD_H, WORLD_W, 900).fill(0xc5dbf0);

        const gg = new Graphics();
        gg.rect(0, 0, WORLD_W, 360).fill(0xe9f3fb);
        gg.rect(0, 360, WORLD_W, 360).fill(0xdfedf9);
        gg.rect(0, 720, WORLD_W, 360).fill(0xd7e8f6);
        gg.rect(0, 1080, WORLD_W, 200).fill(0xcfe2f3);

        // soft snow drifts
        const drifts: [number, number, number, number][] = [
            [62, 388, 108, 42], [662, 656, 110, 44], [74, 930, 100, 40], [648, 1206, 112, 42],
            [360, 118, 126, 32], [190, 660, 38, 13], [520, 930, 34, 12], [646, 392, 38, 14],
        ];
        for (const [dx, dy, rx, ry] of drifts) {
            gg.ellipse(dx, dy + 4, rx, ry).fill({ color: 0x9fc0e0, alpha: 0.25 });
            gg.ellipse(dx, dy, rx, ry).fill({ color: 0xffffff, alpha: 0.55 });
        }

        let seed = 12345;
        const rnd = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        // sparkles on the open snow
        for (let i = 0; i < 70; i++) {
            const sx = 12 + rnd() * (WORLD_W - 24);
            const sy = 150 + rnd() * 1100;
            if (sx > 256 && sx < 464) continue;
            gg.circle(sx, sy, 1.4 + rnd() * 1.6).fill({ color: 0xffffff, alpha: 0.5 + rnd() * 0.4 });
        }

        // the road (vertical, full height)
        gg.rect(278, 0, 164, WORLD_H).fill(0xc2d9ec);
        gg.rect(286, 0, 148, WORLD_H).fill(0x4b5a7b);
        gg.rect(288, 0, 70, WORLD_H).fill({ color: 0x56678c, alpha: 0.55 });
        gg.rect(430, 0, 4, WORLD_H).fill({ color: 0x2f3a55, alpha: 0.35 });
        gg.rect(294, 0, 4, WORLD_H).fill({ color: 0xffffff, alpha: 0.3 });
        gg.rect(422, 0, 4, WORLD_H).fill({ color: 0xffffff, alpha: 0.26 });
        for (let y = -30; y < WORLD_H + 40; y += 88) {
            gg.roundRect(357, y, 6, 46, 3).fill({ color: 0xf5d37c, alpha: 0.92 });
        }
        // slush + snow specks pushed to the kerbs
        for (let i = 0; i < 26; i++) {
            const y = rnd() * WORLD_H;
            const leftSide = rnd() < 0.5;
            gg.ellipse(leftSide ? 300 + rnd() * 12 : 418 - rnd() * 12, y, 8 + rnd() * 8, 4 + rnd() * 3).fill({
                color: 0xe6f1fa,
                alpha: 0.3 + rnd() * 0.3,
            });
        }
        // scalloped snow banks flanking the road
        gg.rect(266, 0, 16, WORLD_H).fill(0xf1f8fe);
        gg.rect(438, 0, 16, WORLD_H).fill(0xf1f8fe);
        for (let y = 18; y < WORLD_H + 30; y += 56) {
            gg.circle(274, y + rnd() * 8, 12 + rnd() * 3).fill(0xffffff);
            gg.circle(446, y + 14 + rnd() * 8, 12 + rnd() * 3).fill(0xffffff);
        }
        // snowy edges top and bottom
        gg.ellipse(360, -44, 440, 76).fill(0xf3f9fe);
        gg.ellipse(360, WORLD_H + 44, 440, 72).fill(0xf3f9fe);
        groundLayer.addChild(gg);

        // houses
        for (const side of ['L', 'R'] as const) {
            for (let row = 0; row < 4; row++) {
                const h = makeHouse(houseRoof(staticHouses.length));
                staticHouses.push(h);
                h.position.set(HOUSE_X[side], ROW_Y[row] - HOUSE_H / 2);
                staticLayer.addChild(h);
            }
        }

        // pines tucked into the outer corners of the yards between houses
        const pines: [number, number, number][] = [
            [60, 388, 0.82], [660, 390, 0.8], [60, 660, 0.8], [660, 658, 0.84],
            [64, 926, 0.82], [656, 924, 0.8], [54, 1214, 0.82], [666, 1216, 0.84],
        ];
        for (const [px, py, ps] of pines) {
            const p = makePine(ps);
            p.position.set(px, py);
            staticLayer.addChild(p);
        }

        // snowmen + drifts for cosiness (kept out of the driveways and spawn spots)
        const snowmen: [number, number][] = [
            [114, 396], [606, 398], [114, 662], [606, 662], [120, 1192], [604, 1194],
        ];
        for (const [sx, sy] of snowmen) {
            const s = makeSnowman();
            s.position.set(sx, sy);
            staticLayer.addChild(s);
        }
        const deco: [number, number, number, number][] = [
            [104, 392, 36, 13], [628, 660, 34, 12], [108, 930, 32, 11], [560, 1200, 42, 15], [100, 1200, 38, 13],
        ];
        for (const [dx, dy, rx, ry] of deco) {
            const d = makeDrift(rx, ry);
            d.position.set(dx, dy);
            staticLayer.addChild(d);
        }
    }

    /* ================================================================ */
    /* Job setup                                                         */
    /* ================================================================ */

    function applyResize(): void {
        worldOffsetY = Math.max(0, (stage.designHeight() - WORLD_H) / 2);
        placeCamera(0, 0);
    }

    /** Position the world for the current zoom, plus a shake offset. */
    function placeCamera(shakeX: number, shakeY: number): void {
        const k = zoom * zoom * (3 - 2 * zoom);
        const z = 1 + 0.55 * k;
        const dh = stage.designHeight();
        const x = clamp(k * (WORLD_W / 2 - zoomX * z), WORLD_W - WORLD_W * z, 0);
        const wantY = (1 - k) * worldOffsetY + k * (dh / 2 - zoomY * z);
        const y = clamp(wantY, dh - worldOffsetY - WORLD_H * z, worldOffsetY);
        world.scale.set(z);
        world.position.set(x + shakeX, y + shakeY);
    }

    function drawDrivewaySurface(rect: DwRect): void {
        const g = new Graphics();
        const { x, y, w, h } = rect;
        g.roundRect(x - 4, y - 3, w + 8, h + 8, 14).fill({ color: 0x1e3a5f, alpha: 0.12 });
        g.roundRect(x, y, w, h, 9).fill(0xa9bbcf);
        g.roundRect(x + 2, y + 2, w - 4, h - 4, 7).fill(0xb6c7da);
        for (let c = 1; c < CELL_COLS; c++) {
            g.roundRect(x + (c * w) / CELL_COLS - 1, y + 2, 2, h - 4, 1).fill({ color: 0x8195ad, alpha: 0.5 });
        }
        for (let r = 1; r < CELL_ROWS; r++) {
            g.roundRect(x + 2, y + (r * h) / CELL_ROWS - 1, w - 4, 2, 1).fill({ color: 0x8195ad, alpha: 0.42 });
        }
        g.roundRect(x + 10, y + 7, 16, 4, 2).fill({ color: 0xffffff, alpha: 0.35 });
        g.roundRect(x + w - 34, y + h - 14, 20, 4, 2).fill({ color: 0xffffff, alpha: 0.3 });
        jobLayer.addChild(g);
    }

    function startJob(requested: number): void {
        const id = requested === DAILY_ID ? DAILY_ID : clamp(Math.floor(requested) || 1, 1, JOBS.length);
        const replay = (store.get().save.stars[String(id)] ?? 0) > 0;
        if (id === DAILY_ID) job = dailyJob(today());
        else job = replay ? shuffledJob(id, Math.floor(Math.random() * 0x7fffffff)) : getJob(id);

        // wipe everything dynamic
        clearContainer(jobLayer);
        clearContainer(snowLayer);
        clearContainer(groundFxLayer);
        clearContainer(pickupLayer);
        clearContainer(carLayer);
        clearContainer(ballLayer);
        clearContainer(mimicLayer);
        clearContainer(bigLayer);
        for (const h of staticHouses) h.visible = true;
        big = null;
        houseOutcome = 'none';
        lastHit = null;
        slowT = 0;
        digT = 0;
        gustT = 0;
        zoom = 0;
        applyResize();
        clearContainer(floatLayer);
        clearContainer(bannerLayer);
        floats.length = 0;
        bannerC = null;
        dwStates = new Map();
        cells = [];
        mimics = [];
        pickups = [];
        portals = [];
        balls = [];
        cars = [];
        foundRun = [];
        newRun = [];
        toastQueue.length = 0;
        toastGap = 0;
        ptrActive = false;
        ptrId = -1;
        keys.clear();
        for (const p of particles) {
            p.active = false;
            p.life = 0;
            p.g.visible = false;
        }

        // tuning (upgrades)
        const t = tuning(store.get().save.upgrades);
        maxHearts = t.maxHearts;
        hearts = maxHearts;
        tips = 0;
        combo = 0;
        comboT = 0;
        bestCombo = 0;
        clearedCount = 0;
        timeLeft = job.time;
        lastSec = Math.ceil(job.time);
        invuln = 0;
        shake = 0;
        sweepT = 0;
        portalCd = 0;
        stepT = 0;
        sinkT = 0;
        movingT = 0;
        ballT = 1.6;
        carT = 1.0;
        runPhase = 'intro';
        introT = 1.35;
        clearDelay = 0;

        for (const key of job.dws) drawDrivewaySurface(getDw(key));
        totalDws = job.dws.length * job.waves.length;
        layWave(0);

        // spawn just below the first driveway on the route
        const first = dwStates.get(job.dws[0])!.rect;
        player.x = first.x + first.w / 2;
        player.y = first.y + first.h + 30;
        player.moving = false;
        facing.x = 0;
        facing.y = 1;
        flip = 1;
        playerArt.root.position.set(player.x, player.y);
        playerArt.root.scale.set(1);
        playerArt.root.rotation = 0;
        playerArt.root.alpha = 1;
        comboBar.visible = false;

        showBanner();

        store.patch({
            jobId: id,
            jobName: job.name,
            jobTagline: job.tagline,
            hint: job.hint,
            runSeq: store.get().runSeq + 1,
            timeLeft: lastSec,
            drivewaysCleared: 0,
            drivewaysTotal: totalDws,
            hearts,
            maxHearts,
            tips: 0,
            combo: 0,
            foundThisRun: 0,
            newItem: null,
            toast: null,
        });
        track('job_started', { job: id, name: job.name });
    }

    /** Bury the street: snow, surprises and mimic mounds for snowfall `w`. */
    function layWave(w: number): void {
        wave = w;
        clearContainer(snowLayer);
        clearContainer(groundFxLayer);
        clearContainer(mimicLayer);
        for (const d of dwStates.values()) d.badge?.destroy({ children: true });
        dwStates = new Map();
        cells = [];
        mimics = [];
        portals = [];

        // specials lookup (items and hazards never share a cell: see buildJob)
        const specials = new Map<string, { item?: string; hazard?: HazardKind }>();
        for (const it of job.waves[w].items) {
            const k = `${it.dw}:${it.cell}`;
            specials.set(k, { ...(specials.get(k) ?? {}), item: it.item });
        }
        for (const hz of job.waves[w].hazards) {
            const k = `${hz.dw}:${hz.cell}`;
            specials.set(k, { ...(specials.get(k) ?? {}), hazard: hz.type });
        }

        const cw = DRIVE_W / CELL_COLS;
        const ch = DRIVE_H / CELL_ROWS;
        for (const key of job.dws) {
            const rect = getDw(key);
            const dws: DwState = { rect, remaining: CELLS_PER_DW, cells: [], badge: null, badgeT: 0, done: false };
            dwStates.set(key, dws);
            for (let idx = 0; idx < CELLS_PER_DW; idx++) {
                const cc = cellCenter(rect, idx);
                const sp = specials.get(`${key}:${idx}`);
                const snowG = makeSnowTile(cw, ch);
                snowG.position.set(cc.x, cc.y);
                if (sp?.hazard === 'mimic') snowG.visible = false; // hidden under the mimic mound
                snowLayer.addChild(snowG);
                const cell: CellState = {
                    dw: dws,
                    idx,
                    x: cc.x,
                    y: cc.y,
                    cleared: false,
                    snow: snowG,
                    popT: 0,
                    fallT: 0,
                    itemId: sp?.item ?? null,
                    hazard: sp?.hazard ?? null,
                    mimic: null,
                };
                dws.cells.push(cell);
                cells.push(cell);
            }
        }
        // mimic mounds
        for (const hz of job.waves[w].hazards) {
            if (hz.type !== 'mimic') continue;
            const cell = cells.find((c) => c.dw.rect.key === hz.dw && c.idx === hz.cell);
            if (!cell) continue;
            const art = makeMimic();
            art.root.position.set(cell.x, cell.y);
            drawMimicFace(art.face, 'hidden');
            mimicLayer.addChild(art.root);
            const m: Mimic = {
                root: art.root,
                art,
                x: cell.x,
                y: cell.y,
                state: 'hidden',
                t: 0,
                hitCd: 0,
                wob: Math.random() * 6,
                cell,
            };
            cell.mimic = m;
            mimics.push(m);
        }
    }

    /** The street is clear... and then it snows again. */
    function nextSnowfall(): void {
        layWave(wave + 1);
        const last = wave === job.waves.length - 1;
        for (const c of cells) {
            c.fallT = 0.25 + Math.random() * 0.45;
            c.snow.alpha = 0;
        }
        const healed = hearts < maxHearts;
        if (healed) {
            hearts += 1;
            store.patch({ hearts });
        }
        // Don't bury the player on top of a live surprise's trigger.
        invuln = Math.max(invuln, 1);
        gustT = 1.6;
        sfx.portal();
        buzz('medium');
        shake = 0.2;
        floatText(360, 600, last && wave > 1 ? 'ONE LAST SNOWFALL!' : 'IT SNOWED AGAIN!', 0x9fe7ff, 44);
        emitToast(
            '🌨️',
            'Fresh snow. Fresh surprises.',
            `${healed ? 'Quick cocoa: +1 heart. ' : ''}${last ? 'Last layer!' : 'Clear it all again!'}`,
            'info'
        );
    }

    function showBanner(): void {
        const c = new Container();
        const bg = new Graphics();
        bg.roundRect(-232, -54, 464, 108, 28).fill({ color: INK, alpha: 0.9 });
        bg.roundRect(-232, -54, 464, 108, 28).stroke({ width: 3, color: 0xffb23e, alpha: 0.85 });
        c.addChild(bg);
        const top = new Text({
            text: job.dayKey ? "TODAY'S MYSTERY STREET" : `JOB ${job.id} OF ${JOBS.length}`,
            style: { fontFamily: GAME_FONT, fontSize: 17, fontWeight: '700', letterSpacing: 3, fill: 0xffb23e },
        });
        top.anchor.set(0.5);
        top.y = -30;
        c.addChild(top);
        const name = new Text({
            text: job.name,
            style: { fontFamily: GAME_FONT, fontSize: 36, fontWeight: '700', fill: 0xffffff },
        });
        name.anchor.set(0.5);
        name.y = 2;
        if (name.width > 410) name.scale.set(410 / name.width);
        c.addChild(name);
        const tag = new Text({
            text: job.tagline,
            style: { fontFamily: GAME_FONT, fontSize: 16, fontWeight: '500', fill: 0xcfe2f4 },
        });
        tag.anchor.set(0.5);
        tag.y = 35;
        if (tag.width > 410) tag.scale.set(410 / tag.width);
        c.addChild(tag);
        c.position.set(WORLD_W / 2, 640);
        c.alpha = 0;
        bannerLayer.addChild(c);
        bannerC = c;
        bannerT = 0;
    }

    /* ================================================================ */
    /* Feedback: toasts, particles, floating text                         */
    /* ================================================================ */

    function emitToast(emoji: string, text: string, sub: string | undefined, kind: ToastKind): void {
        if (toastQueue.length >= 5) toastQueue.shift();
        toastQueue.push({ emoji, text, sub, kind });
    }

    function updateToasts(dt: number): void {
        if (toastGap > 0) toastGap -= dt;
        if (toastQueue.length > 0 && toastGap <= 0) {
            const n = toastQueue.shift();
            if (n) pushToast(n.emoji, n.text, n.sub, n.kind);
            toastGap = 1.05;
        }
    }

    function updateBanner(dt: number): void {
        if (!bannerC) return;
        bannerT += dt;
        const k = Math.min(1, bannerT / 0.25);
        bannerC.alpha = bannerT < 1.0 ? k : Math.max(0, 1 - (bannerT - 1.0) / 0.35);
        const s = 0.86 + 0.14 * easeOutBack(k);
        bannerC.scale.set(s);
        if (bannerT > 1.36) {
            bannerC.destroy({ children: true });
            bannerC = null;
        }
    }

    function burst(x: number, y: number, n: number, color: number, speed: number, size: number, ttl: number, alphaMul = 1): void {
        for (let i = 0; i < n; i++) {
            const p = particles.find((q) => !q.active);
            if (!p) return;
            const a = Math.random() * Math.PI * 2;
            const sp = speed * (0.35 + Math.random() * 0.65);
            p.x = x + (Math.random() - 0.5) * 14;
            p.y = y + (Math.random() - 0.5) * 10;
            p.vx = Math.cos(a) * sp;
            p.vy = Math.sin(a) * sp * 0.8 - 30;
            p.life = ttl * (0.7 + Math.random() * 0.5);
            p.ttl = p.life;
            p.size = size * (0.6 + Math.random() * 0.7);
            p.baseAlpha = alphaMul;
            p.g.tint = color;
            p.g.visible = true;
            p.g.alpha = alphaMul;
            p.g.position.set(p.x, p.y);
            p.g.scale.set(p.size);
            p.active = true;
        }
    }

    /** Snow thrown forward off the shovel. */
    function spray(x: number, y: number): void {
        for (let i = 0; i < 4; i++) {
            const p = particles.find((q) => !q.active);
            if (!p) return;
            burstInto(p, x, y, facing.x * 190 + (Math.random() - 0.5) * 150, facing.y * 190 + (Math.random() - 0.5) * 150 - 50);
        }
    }

    function burstInto(p: Particle, x: number, y: number, vx: number, vy: number): void {
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = p.ttl = 0.4 + Math.random() * 0.25;
        p.size = 4 + Math.random() * 6;
        p.baseAlpha = 1;
        p.g.tint = 0xffffff;
        p.g.visible = true;
        p.active = true;
    }

    function floatText(x: number, y: number, str: string, color: number, size = 24): void {
        if (floats.length > 28) return;
        const t = new Text({
            text: str,
            style: {
                fontFamily: GAME_FONT,
                fontSize: size,
                fontWeight: '700',
                fill: color,
                stroke: { color: INK, width: Math.max(4, size * 0.2), join: 'round' },
            },
        });
        t.anchor.set(0.5);
        t.position.set(x, y);
        floatLayer.addChild(t);
        floats.push({ node: t, x, y, age: 0, ttl: 0.85 });
    }

    function updateFx(dt: number): void {
        for (const p of particles) {
            if (!p.active) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
                p.g.visible = false;
                continue;
            }
            p.vy += 90 * dt;
            p.vx *= 1 - 2.4 * dt;
            p.vy *= 1 - 1.2 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const k = p.life / p.ttl;
            p.g.position.set(p.x, p.y);
            p.g.alpha = p.baseAlpha * Math.min(1, k * 1.6);
            p.g.scale.set(p.size * (0.35 + 0.65 * k));
        }
        for (let i = floats.length - 1; i >= 0; i--) {
            const f = floats[i];
            f.age += dt;
            const k = f.age / f.ttl;
            f.node.y = f.y - (1 - (1 - k) * (1 - k)) * 52;
            f.node.alpha = k < 0.65 ? 1 : Math.max(0, 1 - (k - 0.65) / 0.35);
            const s = k < 0.15 ? 0.72 + (k / 0.15) * 0.4 : 1.12 - Math.min(0.12, (k - 0.15) * 0.5);
            f.node.scale.set(s);
            if (k >= 1) {
                f.node.destroy();
                floats.splice(i, 1);
            }
        }
        for (const c of cells) {
            if (c.fallT > 0 && !c.cleared) {
                c.fallT -= dt;
                const k = clamp(1 - c.fallT / 0.25, 0, 1);
                c.snow.alpha = k;
                c.snow.y = c.y - (1 - k) * 60;
            }
            if (c.popT > 0) {
                c.popT -= dt;
                const k = 1 - Math.max(0, c.popT) / CLEAR_POP;
                c.snow.scale.set(1 + 0.25 * k);
                c.snow.alpha = Math.max(0, 1 - k);
                if (c.popT <= 0) c.snow.visible = false;
            }
        }
        if (gustT > 0) gustT -= dt;
        for (const f of flakes) {
            f.g.y += f.vy * (gustT > 0 ? 9 : 1) * dt;
            f.g.x += Math.sin(clock * 1.3 + f.sway) * 14 * dt;
            if (f.g.y > WORLD_H + 160) f.g.position.set(Math.random() * WORLD_W, -160);
        }
        for (const p of portals) {
            const s = 1 + Math.sin(clock * 6 + p.x) * 0.06;
            p.root.scale.set(s, s * 0.96);
        }
    }

    function patchRun(): void {
        store.patch({ tips, combo, drivewaysCleared: clearedCount, foundThisRun: foundRun.length });
    }

    /* ================================================================ */
    /* Pickups (weird things)                                             */
    /* ================================================================ */

    function spawnPickup(x: number, y: number, itemId: string): void {
        const def = itemById(itemId);
        const c = new Container();
        const glow = new Graphics();
        glow.circle(0, 0, 23).fill({ color: 0xfff3c4, alpha: 0.95 });
        glow.circle(0, 0, 23).stroke({ width: 3, color: 0xffb23e });
        c.addChild(glow);
        const em = new Text({ text: def.emoji, style: { fontFamily: EMOJI_FONT, fontSize: 30 } });
        em.anchor.set(0.5);
        c.addChild(em);
        c.position.set(x, y);
        c.scale.set(0.2);
        pickupLayer.addChild(c);
        pickups.push({ c, x, y, itemId, t: 0, phase: 0 });
        sfx.popOut();
    }

    function collectItem(itemId: string): void {
        const def = itemById(itemId);
        const gain = 100;
        tips += gain;
        foundRun.push(itemId);
        const save = store.get().save;
        const isNew = !save.found.includes(itemId);
        if (isNew) {
            const nextSave: SaveData = { ...save, found: [...save.found, itemId] };
            writeSave(nextSave);
            store.patch({ save: nextSave, newItem: { id: def.id, emoji: def.emoji, name: def.name, blurb: def.blurb } });
            sfx.newItem();
            if (!newRun.includes(itemId)) newRun.push(itemId);
            track('item_found', { id: itemId, first: 1, job: job.id });
            if (nextSave.found.length === 1) funnel(3, 'first_weird_thing_found', 3);
        } else {
            sfx.pickup();
            emitToast(def.emoji, `${def.name} (again)`, `+${gain} tips`, 'info');
        }
        floatText(player.x, player.y - 56, `+${gain}`, 0xffe08a, 24);
        patchRun();
    }

    function updatePickups(dt: number): void {
        for (let i = pickups.length - 1; i >= 0; i--) {
            const p = pickups[i];
            p.t += dt;
            if (p.phase === 0) {
                const k = Math.min(1, p.t / 0.38);
                p.c.y = p.y - Math.sin(k * Math.PI) * 26;
                p.c.scale.set(Math.min(1.2, 0.2 + easeOutBack(k)));
                if (k >= 1) {
                    p.phase = 1;
                    p.t = 0;
                }
            } else {
                const k = Math.min(1, p.t / 0.3);
                const ek = k * k;
                p.c.x = p.x + (player.x - p.x) * ek;
                p.c.y = p.y + (player.y - 12 - p.y) * ek;
                p.c.scale.set(1.15 - 0.8 * ek);
                if (k >= 1) {
                    collectItem(p.itemId);
                    p.c.destroy({ children: true });
                    pickups.splice(i, 1);
                }
            }
        }
    }

    /* ================================================================ */
    /* Surprises                                                          */
    /* ================================================================ */

    function teleportPlayer(fromKey: string): void {
        const all = job.dws.slice();
        let cands = all.filter((k) => k !== fromKey && (dwStates.get(k)?.remaining ?? 0) > 0);
        if (cands.length === 0) cands = all.filter((k) => k !== fromKey);
        if (cands.length === 0) return;
        let dest: { x: number; y: number } | null = null;
        const tries = cands.slice();
        while (tries.length > 0 && !dest) {
            const i = Math.floor(Math.random() * tries.length);
            const dws = dwStates.get(tries.splice(i, 1)[0]);
            if (!dws) continue;
            const free = dws.cells.filter((c) => c.hazard === null);
            if (free.length === 0) continue;
            const c = free[Math.floor(Math.random() * free.length)];
            dest = { x: c.x, y: c.y };
        }
        if (!dest) {
            const r = getDw(all[Math.floor(Math.random() * all.length)]);
            dest = { x: r.x + r.w / 2, y: r.y + r.h + 28 };
        }
        const fx = player.x;
        const fy = player.y;
        burst(fx, fy, 12, 0xa78bfa, 200, 6, 0.5);
        burst(fx, fy, 6, 0x22d3ee, 160, 5, 0.45);
        player.x = dest.x;
        player.y = dest.y;
        ptrActive = false;
        portalCd = Math.max(portalCd, 1.2);
        burst(dest.x, dest.y, 12, 0xa78bfa, 200, 6, 0.5);
        burst(dest.x, dest.y, 6, 0x22d3ee, 160, 5, 0.45);
        floatText(dest.x, dest.y - 44, 'WARP!', 0xc4b5fd, 26);
    }

    function openPortal(c: CellState): void {
        const root = new Container();
        const g = new Graphics();
        g.ellipse(0, 3, 34, 24).fill({ color: INK, alpha: 0.18 });
        g.ellipse(0, 0, 32, 23).fill(0x6d28d9);
        g.ellipse(0, 0, 25, 17).fill(0x22d3ee);
        g.ellipse(0, 0, 17, 11).fill(0xa78bfa);
        g.ellipse(0, 0, 9, 6).fill(0x1e1b4b);
        g.ellipse(-10, -6, 7, 3).fill({ color: 0xffffff, alpha: 0.6 });
        root.addChild(g);
        root.position.set(c.x, c.y);
        groundFxLayer.addChild(root);
        portals.push({ root, x: c.x, y: c.y, key: c.dw.rect.key });
        burst(c.x, c.y, 14, 0xa78bfa, 200, 6, 0.6);
        burst(c.x, c.y, 8, 0x22d3ee, 160, 5, 0.55);
        sfx.portal();
        floatText(c.x, c.y - 36, 'PORTAL!', 0xc4b5fd, 28);
        portalCd = 0.8;
        teleportPlayer(c.dw.rect.key);
    }

    function triggerSinkhole(c: CellState, _t: Tuning): void {
        if (sinkT > 0) return;
        sinkT = 0.9;
        combo = 0;
        comboT = 0;
        patchRun();
        const hole = new Container();
        const g = new Graphics();
        g.ellipse(0, 2, 32, 21).fill(0xcfe2f4);
        g.ellipse(0, 0, 29, 19).fill(0x1b2740);
        g.ellipse(0, 3, 21, 12).fill(0x0e1628);
        g.ellipse(-6, -5, 12, 5).fill({ color: 0x3b5580, alpha: 0.8 });
        hole.addChild(g);
        hole.position.set(c.x, c.y);
        groundFxLayer.addChild(hole);
        const dw = c.dw.rect;
        sinkDest = { x: dw.side === 'L' ? ROAD.x + 16 : ROAD.x + ROAD.w - 16, y: dw.y + dw.h / 2 };
        sfx.sinkhole();
        shake = 0.28;
        ptrActive = false;
        comboBar.visible = false;
        floatText(c.x, c.y - 36, 'SINKHOLE!', 0x8fe3ff, 28);
        emitToast('🕳️', 'Sinkhole!', 'Down you go. Combo lost, dignity intact.', 'warn');
    }

    function wakeMimic(m: Mimic): void {
        m.state = 'waking';
        m.t = 0.5;
        m.hitCd = 0.6;
        m.art.bubble.visible = false;
        drawMimicFace(m.art.face, 'awake');
        sfx.wake();
        shake = 0.2;
        floatText(m.x, m.y - 50, '!', 0xffb23e, 42);
        emitToast('😱', 'That snow pile has TEETH!', 'Run — or BONK it with your shovel!', 'warn');
        if (m.cell && !m.cell.cleared) clearCell(m.cell, tuning(store.get().save.upgrades));
    }

    function bonkMimic(m: Mimic, t: Tuning): void {
        m.state = 'gone';
        m.root.visible = false;
        drawMimicFace(m.art.face, 'dizzy');
        combo += 2;
        comboT = t.comboWindow;
        if (combo > bestCombo) bestCombo = combo;
        const gain = 80 * multiplier(combo);
        tips += gain;
        burst(m.x, m.y, 16, 0xffffff, 230, 6, 0.55);
        burst(m.x, m.y, 8, 0xffe08a, 190, 5, 0.5);
        sfx.bonk();
        buzz('heavy');
        slowT = 0.1;
        shake = 0.3;
        floatText(m.x, m.y - 34, `BONK! +${gain}`, 0xffe08a, 30);
        emitToast('🪏', 'BONK! Mimic busted.', `+${gain} tips`, 'bonk');
        patchRun();
    }

    /* ---------------- the house wakes up ---------------- */

    /** True while an awake house still has to be dealt with. */
    function houseBusy(): boolean {
        return big !== null && (big.state === 'rumble' || big.state === 'chase' || big.state === 'stun');
    }

    function wakeHouse(dw: DwState): void {
        const index = (dw.rect.side === 'L' ? 0 : 4) + dw.rect.row;
        const r = HOUSE_RECTS[index];
        const art = makeHouseMimic(houseRoof(index));
        const x = r.x + r.w / 2;
        const y = r.y + r.h / 2;
        art.root.position.set(x, y);
        art.feet.visible = false;
        bigLayer.addChild(art.root);
        staticHouses[index].visible = false;
        // the bare patch it leaves behind
        const patch = new Graphics();
        patch.roundRect(r.x + 4, r.y + 14, r.w - 8, r.h - 14, 14).fill(0xaebfce);
        patch.roundRect(r.x + 12, r.y + 24, r.w - 24, r.h - 34, 10).fill(0x9aacbd);
        jobLayer.addChild(patch);
        big = {
            art, index, homeX: x, homeY: y, x, y,
            state: 'rumble', t: 1.25, stamina: job.gentle ? 7.5 : 9.5, hp: 3, hitCd: 0, hop: 0,
        };
        houseOutcome = 'chased';
        zoomX = x;
        zoomY = y;
        // Clear the stage: nothing may cover this.
        toastQueue.length = 0;
        store.patch({ toast: null, newItem: null });
        slowT = 0.35;
        shake = 0.3;
        sfx.roar();
        buzz('heavy');
        floatText(x < 360 ? 200 : 520, y + 118, 'THE HOUSE IS AWAKE!', 0xff8a5c, 34);
        emitToast('🏠', 'That was NOT a house!', 'RUN! Or BONK it three times.', 'warn');
        track('house_awake', { job: job.id });
    }

    /** The house is done with you: let the job wrap up if the street is clear. */
    function settleHouse(state: 'dizzy' | 'home', t: number): void {
        if (!big) return;
        big.state = state;
        big.t = t;
        drawHouseFace(big.art.face, state === 'dizzy' ? 'dizzy' : 'sleepy');
        checkStreet();
    }

    function bonkHouse(b: BigHouse, t: Tuning): void {
        b.hp -= 1;
        b.hitCd = 0.55;
        combo += 2;
        comboT = t.comboWindow;
        if (combo > bestCombo) bestCombo = combo;
        const win = b.hp <= 0;
        const gain = 40 * multiplier(combo) + (win ? 150 : 0);
        tips += gain;
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        const d = Math.hypot(dx, dy) || 1;
        b.x = clamp(b.x + (dx / d) * 70, 76, WORLD_W - 76);
        b.y = clamp(b.y + (dy / d) * 70, 200, WORLD_H - 80);
        burst(b.x, b.y, 18, 0xffffff, 280, 8, 0.6);
        burst(b.x, b.y, 8, 0xffe08a, 220, 6, 0.5);
        sfx.bonk();
        sfx.stomp();
        buzz(win ? 'success' : 'heavy');
        slowT = win ? 0.4 : 0.12;
        shake = 0.34;
        floatText(b.x, b.y - 80, win ? `HOUSE BONKED! +${gain}` : `BONK! ${b.hp} to go`, 0xffe08a, win ? 38 : 32);
        patchRun();
        if (win) {
            houseOutcome = 'bonked';
            spawnPickup(clamp(b.x, 60, WORLD_W - 60), b.y + 40, 'doorbell');
            emitToast('🏆', 'You beat up a HOUSE!', `+${gain} tips. The neighbours saw nothing.`, 'bonk');
            track('house_bonked', { job: job.id });
            settleHouse('dizzy', 0.9);
        } else {
            b.state = 'stun';
            b.t = 0.7;
        }
    }

    function updateHouse(dt: number, active: boolean): void {
        const b = big;
        if (!b) return;
        const { art } = b;
        if (b.hitCd > 0) b.hitCd -= dt;
        const pulse = Math.sin(clock * 44);
        if (b.state === 'rumble') {
            b.t -= dt;
            art.body.rotation = pulse * 0.05;
            art.body.scale.set(1 + 0.12 * Math.max(0, 1 - b.t), 1 + 0.12 * Math.max(0, 1 - b.t));
            if (Math.random() < dt * 26) burst(b.x + (Math.random() - 0.5) * 120, b.y + 50, 2, 0xffffff, 170, 6, 0.5);
            if (b.t <= 0) {
                b.state = 'chase';
                b.hop = 0;
                art.feet.visible = true;
                art.body.rotation = 0;
                shake = 0.3;
            }
        } else if (b.state === 'chase') {
            if (!active) return;
            b.stamina -= dt;
            const dx = player.x - b.x;
            const dy = player.y - b.y;
            const d = Math.hypot(dx, dy) || 1;
            // It travels in hops: all of the ground is covered while airborne.
            const before = b.hop;
            b.hop += dt / 0.52;
            const air = Math.sin(Math.PI * (b.hop % 1));
            const sp = (job.gentle ? 112 : 150 + job.id * 4) * 1.57 * air;
            if (d > 10 && sinkT <= 0) {
                b.x = clamp(b.x + (dx / d) * sp * dt, 76, WORLD_W - 76);
                b.y = clamp(b.y + (dy / d) * sp * dt, 200, WORLD_H - 80);
            }
            art.body.y = -air * 30;
            art.feet.y = -air * 22;
            art.body.rotation = Math.sin(Math.PI * b.hop) * 0.07;
            art.body.scale.set(1.12 - air * 0.06, 1.04 + air * 0.12);
            if (Math.floor(b.hop) !== Math.floor(before)) {
                sfx.stomp();
                shake = Math.max(shake, 0.12);
                burst(b.x, b.y + 66, 6, 0xffffff, 190, 6, 0.4);
            }
            if (Math.abs(dx) < 72 && Math.abs(dy) < 66 && hurt('house', b.x, b.y)) {
                sfx.chomp();
                emitToast('🏠', 'Flattened by a house!', 'It hops. Keep moving, or face it and BONK.', 'warn');
                b.state = 'stun';
                b.t = 1.3;
            } else if (b.stamina <= 0) {
                tips += 60;
                patchRun();
                floatText(b.x, b.y - 84, 'OUTRUN! +60', MINT, 32);
                emitToast('😮‍💨', 'You outran a house.', '+60 tips. It is going home to sulk.', 'combo');
                settleHouse('home', 0);
            }
        } else if (b.state === 'stun' || b.state === 'dizzy') {
            if (b.state === 'stun' && !active) return;
            b.t -= dt;
            art.body.y = 0;
            art.feet.y = 0;
            art.body.rotation = Math.sin(clock * 15) * 0.1;
            art.body.scale.set(1.16, 0.94);
            if (b.t <= 0) {
                if (b.state === 'dizzy') drawHouseFace(art.face, 'sleepy');
                b.state = b.state === 'stun' ? 'chase' : 'home';
                b.hop = 0;
            }
        } else {
            const dx = b.homeX - b.x;
            const dy = b.homeY - b.y;
            const d = Math.hypot(dx, dy);
            const step = 270 * dt;
            b.hop += dt / 0.3;
            const air = Math.abs(Math.sin(Math.PI * b.hop));
            art.body.y = -air * 14;
            art.feet.y = -air * 10;
            art.body.rotation = 0;
            art.body.scale.set(1);
            if (d <= step) {
                // Back to pretending. Remove the walker, restore the scenery.
                staticHouses[b.index].visible = true;
                art.root.destroy({ children: true });
                big = null;
                sfx.stomp();
                burst(b.homeX, b.homeY + 56, 12, 0xffffff, 200, 7, 0.5);
                const free = collideHouses(player.x, player.y, 14, -1);
                player.x = free.x;
                player.y = free.y;
                return;
            }
            b.x += (dx / d) * step;
            b.y += (dy / d) * step;
        }
        art.root.position.set(b.x, b.y);
    }

    function hurt(reason: HitReason, fromX: number, fromY: number): boolean {
        if (invuln > 0 || sinkT > 0 || runPhase === 'done' || runPhase === 'clearing') return false;
        // On the very first job surprises scare you, but never end the run.
        hearts = Math.max(job.gentle ? 1 : 0, hearts - 1);
        lastHit = reason;
        buzz('error');
        combo = 0;
        comboT = 0;
        invuln = 1.7;
        const dx = player.x - fromX;
        const dy = player.y - fromY;
        const d = Math.hypot(dx, dy) || 1;
        const nx = clamp(player.x + (dx / d) * 44, X_MIN, X_MAX);
        const ny = clamp(player.y + (dy / d) * 44, Y_MIN, Y_MAX);
        const h = collideHouses(nx, ny, 14, big?.index ?? -1);
        player.x = h.x;
        player.y = h.y;
        ptrActive = false;
        shake = 0.32;
        floatText(player.x, player.y - 52, 'OUCH!', 0xff6b6b, 28);
        burst(player.x, player.y, 8, 0xff9aa2, 170, 5, 0.45);
        store.patch({ hearts, combo: 0 });
        track('player_hurt', { reason, job: job.id });
        if (hearts <= 0) finish(false, 'hearts');
        return true;
    }

    /* ================================================================ */
    /* Shovelling                                                         */
    /* ================================================================ */

    function doSweep(t: Tuning): void {
        const off = 26 + t.scoopRadius * 0.5;
        const tx = player.x + facing.x * off;
        const ty = player.y + facing.y * off;
        const r = t.scoopRadius;
        const r2 = r * r;
        const toClear: CellState[] = [];
        for (let i = 0; i < cells.length; i++) {
            const c = cells[i];
            if (c.cleared) continue;
            const dx = c.x - tx;
            const dy = c.y - ty;
            if (dx * dx + dy * dy > r2) continue;
            if (c.mimic && c.mimic.state !== 'gone') {
                if (c.mimic.state === 'hidden' && c.mimic.hitCd <= 0) wakeMimic(c.mimic);
                continue;
            }
            toClear.push(c);
        }
        for (const c of toClear) clearCell(c, t);
        for (const m of mimics) {
            if (m.state !== 'chasing') continue;
            const dx = m.x - tx;
            const dy = m.y - ty;
            const rr = r + 16;
            if (dx * dx + dy * dy <= rr * rr) bonkMimic(m, t);
        }
        if (big && big.state === 'chase' && big.hitCd <= 0) {
            if (Math.abs(big.x - tx) < 62 + r * 0.6 && Math.abs(big.y - ty) < 54 + r * 0.6) bonkHouse(big, t);
        }
    }

    function clearCell(c: CellState, t: Tuning): void {
        if (c.cleared) return;
        c.cleared = true;
        c.popT = CLEAR_POP;
        c.dw.remaining -= 1;
        digT = DIG_DRAG_TIME;
        combo += 1;
        comboT = t.comboWindow;
        if (combo > bestCombo) bestCombo = combo;
        const mult = multiplier(combo);
        const gain = 5 * mult;
        tips += gain;
        burst(c.x, c.y, 3, 0xffffff, 130, 5, 0.42);
        spray(c.x, c.y);
        sfx.crunch(combo);
        if (gain > 5) {
            floatText(c.x + (Math.random() - 0.5) * 12, c.y - 12, `+${gain}`, mult >= 3 ? 0xffd76a : 0xffffff, 19);
        }
        if (mult > multiplier(combo - 1)) {
            sfx.comboUp(combo);
            floatText(player.x, player.y - 66, `${mult}x TIPS!`, multColor(mult), 34);
        }
        patchRun();

        if (c.itemId) spawnPickup(c.x, c.y, c.itemId);
        if (c.hazard === 'sinkhole') triggerSinkhole(c, t);
        else if (c.hazard === 'portal') openPortal(c);

        if (c.dw.remaining <= 0 && !c.dw.done) completeDriveway(c.dw);
    }

    function completeDriveway(dw: DwState): void {
        dw.done = true;
        clearedCount += 1;
        const bonus = 40 + 15 * multiplier(combo);
        tips += bonus;
        patchRun();

        const badge = new Container();
        const g = new Graphics();
        g.circle(0, 3, 24).fill({ color: INK, alpha: 0.22 });
        g.circle(0, 0, 24).fill(0xffffff).stroke({ width: 4, color: 0x2fbf8f });
        g.moveTo(-10, 0).lineTo(-3, 8).lineTo(11, -8).stroke({ width: 5, color: 0x2fbf8f, cap: 'round', join: 'round' });
        badge.addChild(g);
        const cx = dw.rect.x + dw.rect.w / 2;
        const cy = dw.rect.y + dw.rect.h / 2;
        badge.position.set(cx, cy);
        badge.scale.set(0.2);
        jobLayer.addChild(badge);
        dw.badge = badge;
        dw.badgeT = 0;

        burst(cx, cy, 14, MINT, 200, 6, 0.6);
        burst(cx, cy, 8, 0xffffff, 160, 5, 0.55);
        sfx.drivewayDone();
        buzz('light');
        floatText(cx, cy - 44, `CLEARED! +${bonus}`, MINT, 26);
        if (clearedCount === job.houseAt) wakeHouse(dw);
        else emitToast('🏡', 'Driveway cleared!', `+${bonus} tip bonus`, 'combo');

        checkStreet();
    }

    /** Called whenever a driveway is finished or a house settles down. */
    function checkStreet(): void {
        if (houseBusy()) return;
        if (clearedCount >= totalDws) celebrate();
        else if (clearedCount === (wave + 1) * job.dws.length) nextSnowfall();
    }

    function celebrate(): void {
        runPhase = 'clearing';
        clearDelay = 1.25;
        ptrActive = false;
        burst(360, 620, 40, 0xffffff, 330, 8, 0.95);
        burst(360, 620, 20, 0xffb23e, 290, 7, 0.9);
        floatText(360, 560, 'STREET CLEARED!', 0xffb23e, 46);
    }

    /* ================================================================ */
    /* Finishing a job                                                    */
    /* ================================================================ */

    function finish(success: boolean, reason: 'clear' | 'time' | 'hearts'): void {
        if (runPhase === 'done') return;
        runPhase = 'done';
        ptrActive = false;
        keys.clear();
        comboBar.visible = false;

        const timeBonus = success ? Math.round(Math.max(0, timeLeft) * 4) : 0;
        const total = tips + timeBonus;
        const save = store.get().save;
        const dayKey = job.dayKey;
        const d = save.daily;
        const firstToday = success && dayKey !== null && d.last !== dayKey;
        const streak = firstToday ? (d.last === previousDay(dayKey) ? d.streak + 1 : 1) : d.streak;
        const streakBonus = firstToday ? 50 * Math.min(7, streak) : 0;
        const prevDaily = d.bestDay === dayKey ? d.best : 0;
        const prevStars = save.stars[String(job.id)] ?? 0;
        const stars = success ? (total >= job.par[2] ? 3 : total >= job.par[1] ? 2 : 1) : 0;
        const prevBest = dayKey ? prevDaily : (save.best[String(job.id)] ?? 0);
        const isNewBest = success && total > prevBest;
        const nextJobId = !dayKey && job.id < JOBS.length ? job.id + 1 : null;
        const newUnlocked = success && nextJobId !== null && save.unlocked < nextJobId;
        const nextSave: SaveData = {
            ...save,
            wallet: save.wallet + total + streakBonus,
            unlocked: success && nextJobId !== null ? Math.max(save.unlocked, nextJobId) : save.unlocked,
            currentJob: dayKey ? save.currentJob : success && nextJobId !== null ? nextJobId : job.id,
            stars: success && !dayKey ? { ...save.stars, [String(job.id)]: Math.max(prevStars, stars) } : { ...save.stars },
            best: isNewBest && !dayKey ? { ...save.best, [String(job.id)]: total } : { ...save.best },
            found: save.found.slice(),
            totalTips: save.totalTips + total + streakBonus,
            runs: save.runs + 1,
            jobsDone: save.jobsDone + (success ? 1 : 0),
            daily: dayKey
                ? {
                      last: success ? dayKey : d.last,
                      streak,
                      bestDay: isNewBest ? dayKey : d.bestDay,
                      best: isNewBest ? total : d.best,
                  }
                : d,
        };
        writeSave(nextSave);

        const foundThisRun = foundRun.filter((id, i) => foundRun.indexOf(id) === i);
        const elapsed = Math.max(1, job.time - Math.max(0, timeLeft));
        const result: JobResult = {
            jobId: job.id,
            jobName: job.name,
            tagline: job.tagline,
            success,
            reason,
            tips,
            clearBonus: timeBonus,
            total,
            timeLeft: Math.max(0, Math.round(timeLeft)),
            elapsed,
            stars,
            prevStars,
            heartsLeft: Math.max(0, hearts),
            foundThisRun,
            foundNew: newRun.slice(),
            par: job.par,
            nextJobId,
            newUnlocked,
            best: Math.max(prevBest, success ? total : 0),
            isNewBest,
            jobCount: JOBS.length,
            nextJobName: nextJobId ? getJob(nextJobId).name : null,
            lastHit: reason === 'hearts' ? lastHit : null,
            house: houseOutcome,
            daily: dayKey ? { streak, streakBonus } : null,
        };

        store.patch({
            save: nextSave,
            result,
            overlay: success ? 'complete' : 'failed',
            overlayReturn: 'none',
            hearts,
            tips,
            combo: 0,
            foundThisRun: foundThisRun.length,
        });
        if (success) sfx.complete();
        else sfx.fail();
        track('job_finished', {
            job: job.id,
            success: success ? 1 : 0,
            reason,
            total,
            tips,
            stars,
            time_left: result.timeLeft,
        });
        if (success) {
            if (job.id === 1 && save.jobsDone === 0) funnel(4, 'first_job_complete', 4);
            void submitScore(total, elapsed, { job: job.id, stars }, dayKey !== null).then(() =>
                store.patch({ boardSeq: store.get().boardSeq + 1 })
            );
        }
    }

    /* ================================================================ */
    /* Player movement + visuals                                          */
    /* ================================================================ */

    function movePlayer(dt: number, t: Tuning): void {
        let ix = 0;
        let iy = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
        if (ix !== 0 || iy !== 0) {
            const l = Math.hypot(ix, iy);
            ix /= l;
            iy /= l;
            ptrActive = false;
        } else if (ptrActive) {
            const dx = ptrX - player.x;
            const dy = ptrY - player.y;
            const d = Math.hypot(dx, dy);
            if (d > 6) {
                ix = dx / d;
                iy = dy / d;
            } else {
                ptrActive = false;
            }
        }
        const moving = ix !== 0 || iy !== 0;
        player.moving = moving;
        if (moving) {
            const sp = t.walkSpeed * (digT > 0 ? DIG_DRAG : 1);
            const a = collideHouses(player.x + ix * sp * dt, player.y, 14, big?.index ?? -1);
            const b = collideHouses(a.x, player.y + iy * sp * dt, 14, big?.index ?? -1);
            player.x = clamp(b.x, X_MIN, X_MAX);
            player.y = clamp(b.y, Y_MIN, Y_MAX);
            facing.x = ix;
            facing.y = iy;
            movingT += dt;
            sweepT -= dt;
            if (sweepT <= 0 && runPhase !== 'clearing') {
                sweepT = 0.11;
                doSweep(t);
            }
            stepT -= dt;
            if (stepT <= 0) {
                stepT = 0.17;
                burst(player.x - facing.x * 10, player.y + 24, 2, 0xffffff, 40, 3, 0.35, 0.6);
            }
        } else {
            movingT = 0;
            sweepT = Math.min(sweepT, 0.04);
        }
    }

    function updatePlayerArt(t: Tuning): void {
        playerArt.root.position.set(player.x, player.y);
        if (facing.x > 0.2) flip = 1;
        else if (facing.x < -0.2) flip = -1;
        playerArt.body.scale.x = flip;
        const base = Math.atan2(facing.y, facing.x);
        const swing = player.moving ? Math.sin(movingT * 21) * 0.55 + 0.22 : 0.9;
        playerArt.shovel.rotation = base + swing;
        playerArt.body.y = player.moving ? -Math.abs(Math.sin(movingT * 13)) * 2.4 : 0;
        playerArt.root.alpha = invuln > 0 && Math.floor(clock * 16) % 2 === 0 ? 0.45 : 1;
        comboBar.visible = combo > 0;
        if (comboBar.visible) {
            comboBar.position.set(player.x, player.y - 70);
            comboBar.clear();
            comboBar.roundRect(-28, -4, 56, 8, 4).fill({ color: INK, alpha: 0.6 });
            const k = Math.max(0, Math.min(1, comboT / t.comboWindow));
            comboBar.roundRect(-26, -2, 52 * k, 4, 2).fill(multColor(multiplier(combo)));
        }
    }

    /* ================================================================ */
    /* Hazards                                                            */
    /* ================================================================ */

    function updateMimics(dt: number, active: boolean, t: Tuning): void {
        for (const m of mimics) {
            if (m.state === 'gone') continue;
            if (m.state === 'hidden') {
                const d = Math.hypot(player.x - m.x, player.y - m.y);
                m.art.bubble.visible = active && d < 190 && sinkT <= 0;
                m.root.rotation = 0;
                m.root.scale.set(1 + Math.sin(clock * 2.2 + m.wob) * 0.025, 1 - Math.sin(clock * 2.2 + m.wob) * 0.02);
            } else if (m.state === 'waking') {
                if (!active) continue;
                m.t -= dt;
                m.root.rotation = Math.sin(clock * 46) * 0.09;
                m.root.scale.set(1.1, 1.1);
                if (m.t <= 0) {
                    m.state = 'chasing';
                    m.t = 7.5;
                    // Fair warning: it can't bite until you've had a chance to react.
                    m.hitCd = 0.35;
                }
            } else if (m.state === 'chasing') {
                if (!active) continue;
                m.t -= dt;
                const dx = player.x - m.x;
                const dy = player.y - m.y;
                const d = Math.hypot(dx, dy) || 1;
                const sp = job.gentle ? 100 : 150 + job.id * 4;
                if (d > 8) {
                    m.x = clamp(m.x + (dx / d) * sp * dt, 30, WORLD_W - 30);
                    m.y = clamp(m.y + (dy / d) * sp * dt, Y_MIN, Y_MAX);
                }
                m.root.position.set(m.x, m.y);
                m.wob += dt * 14;
                m.root.rotation = Math.sin(m.wob) * 0.14;
                m.art.bubble.visible = false;
                if (d < 30 + PLAYER_R && sinkT <= 0 && m.hitCd <= 0) {
                    if (hurt('chomp', m.x, m.y)) {
                        sfx.chomp();
                        m.state = 'cooling';
                        m.t = 3.0;
                        m.root.rotation = 0;
                        m.root.scale.set(1.06, 0.9);
                        drawMimicFace(m.art.face, 'hidden');
                        emitToast('😬', 'CHOMP! Shake it off.', 'That snow pile was a mimic.', 'warn');
                    }
                }
                if (m.state === 'chasing' && (m.t <= 0 || d > 420)) {
                    m.state = 'cooling';
                    m.t = 1.8;
                    m.root.rotation = 0;
                    m.root.scale.set(1, 1);
                    drawMimicFace(m.art.face, 'hidden');
                }
            } else if (m.state === 'cooling') {
                m.root.scale.set(1 + Math.sin(clock * 9 + m.wob) * 0.03, 1);
                if (!active) continue;
                m.t -= dt;
                if (m.t <= 0) {
                    m.state = 'hidden';
                    m.hitCd = 0.6;
                    m.root.rotation = 0;
                    m.root.scale.set(1, 1);
                }
            }
        }
        void t;
    }

    function spawnBall(speed: number): void {
        const fromTop = Math.random() < 0.5;
        const x = (fromTop ? ROAD.laneL : ROAD.laneR) + (Math.random() - 0.5) * 6;
        const y = fromTop ? -36 : WORLD_H + 36;
        const c = new Container();
        const g = new Graphics();
        g.circle(3, 4, 30).fill({ color: 0x1b2740, alpha: 0.2 });
        g.circle(0, 0, 29).fill(0xcfe3f5);
        g.circle(-2, -3, 27).fill(0xffffff);
        g.arc(-2, -3, 19, Math.PI * 0.15, Math.PI * 0.75, false).stroke({ width: 3, color: 0xbcd6ee, cap: 'round' });
        g.arc(-2, -3, 11, Math.PI * 1.1, Math.PI * 1.6, false).stroke({ width: 3, color: 0xbcd6ee, cap: 'round' });
        g.circle(12, 10, 4).fill({ color: 0xcfe3f5, alpha: 0.9 });
        g.circle(-14, 11, 3).fill({ color: 0xcfe3f5, alpha: 0.9 });
        c.addChild(g);
        c.position.set(x, y);
        ballLayer.addChild(c);
        balls.push({ root: c, x, y, vy: fromTop ? speed : -speed, phase: Math.random() * 6 });
    }

    function updateBalls(dt: number): void {
        for (let i = balls.length - 1; i >= 0; i--) {
            const b = balls[i];
            b.y += b.vy * dt;
            b.x += Math.sin(clock * 3 + b.phase) * 16 * dt;
            b.root.position.set(b.x, b.y);
            b.root.rotation += dt * 4 * Math.sign(b.vy);
            const dx = player.x - b.x;
            const dy = player.y - b.y;
            if (dx * dx + dy * dy < 44 * 44 && sinkT <= 0) {
                if (hurt('ball', b.x, b.y)) {
                    sfx.snowHit();
                    emitToast('⛄', 'Snowballed!', 'Watch the road — those things roll fast.', 'warn');
                    burst(b.x, b.y, 14, 0xffffff, 220, 6, 0.5);
                    b.root.destroy({ children: true });
                    balls.splice(i, 1);
                    continue;
                }
            }
            if (b.y < -90 || b.y > WORLD_H + 90) {
                b.root.destroy({ children: true });
                balls.splice(i, 1);
            }
        }
    }

    function spawnCar(lane: number): void {
        const col = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
        const c = makeCar(col);
        const sp = 215 + job.id * 6;
        const x = lane === 0 ? ROAD.laneL + 4 : ROAD.laneR - 4;
        const y = lane === 0 ? WORLD_H + 72 : -72;
        c.position.set(x, y);
        c.rotation = lane === 0 ? -Math.PI / 2 : Math.PI / 2;
        carLayer.addChild(c);
        cars.push({ root: c, x, y, vy: lane === 0 ? -sp : sp, lane });
        if (Math.abs(player.y - clamp(y, 0, WORLD_H)) < 320) sfx.honk();
    }

    function updateCars(dt: number): void {
        for (let i = cars.length - 1; i >= 0; i--) {
            const c = cars[i];
            c.y += c.vy * dt;
            c.root.position.set(c.x, c.y);
            if (sinkT <= 0 && Math.abs(player.x - c.x) < 35 && Math.abs(player.y - c.y) < 60) {
                if (hurt('car', c.x, c.y)) {
                    sfx.honk();
                    sfx.bonk();
                    player.x = clamp(player.x + (player.x < c.x ? -58 : 58), X_MIN, X_MAX);
                    shake = 0.4;
                    emitToast('🚗', 'Honk honk!', 'Cars do not brake for shovels.', 'warn');
                }
            }
            if (c.y < -140 || c.y > WORLD_H + 140) {
                c.root.destroy({ children: true });
                cars.splice(i, 1);
            }
        }
    }

    /* ================================================================ */
    /* Main loop                                                          */
    /* ================================================================ */

    const tick = (ticker: Ticker): void => {
        let dt = Math.min(0.05, ticker.deltaMS / 1000);
        const st = store.get();
        if (disposed || st.phase !== 'playing' || st.paused || st.overlay !== 'none') {
            ptrActive = false;
            keys.clear();
            return;
        }
        if (slowT > 0) {
            slowT -= dt;
            dt *= 0.25;
        }
        clock += dt;
        const t = tuning(st.save.upgrades);
        if (t.maxHearts !== maxHearts) {
            const d = t.maxHearts - maxHearts;
            maxHearts = t.maxHearts;
            if (d > 0) hearts = Math.min(maxHearts, hearts + d);
            else hearts = Math.min(hearts, maxHearts);
            store.patch({ hearts, maxHearts });
        }

        updateBanner(dt);
        updateToasts(dt);

        if (runPhase === 'intro') {
            introT -= dt;
            if (introT <= 0) runPhase = 'playing';
        } else if (runPhase === 'playing') {
            // The street is done: don't let the clock steal a win from a house fight.
            if (clearedCount < totalDws) timeLeft -= dt;
            const sec = Math.max(0, Math.ceil(timeLeft));
            if (sec !== lastSec) {
                lastSec = sec;
                store.patch({ timeLeft: sec });
                if (sec <= 5 && sec > 0) sfx.tick();
            }
            if (timeLeft <= 0) {
                timeLeft = 0;
                finish(false, 'time');
                updateFx(dt);
                return;
            }
        } else if (runPhase === 'clearing') {
            clearDelay -= dt;
            if (clearDelay <= 0) {
                finish(true, 'clear');
                updateFx(dt);
                return;
            }
        }

        if (runPhase === 'done') {
            updateFx(dt);
            return;
        }

        // cooldowns
        if (invuln > 0) invuln -= dt;
        if (portalCd > 0) portalCd -= dt;
        if (digT > 0) digT -= dt;
        for (const m of mimics) if (m.hitCd > 0) m.hitCd -= dt;

        // combo decay
        if (combo > 0 && runPhase !== 'clearing') {
            comboT -= dt;
            if (comboT <= 0) {
                combo = 0;
                comboT = 0;
                store.patch({ combo: 0 });
            }
        }

        const active = runPhase === 'intro' || runPhase === 'playing';

        // ----- player -----
        if (sinkT > 0) {
            sinkT -= dt;
            const k = 1 - Math.max(0, sinkT) / 0.9;
            playerArt.root.scale.set(Math.max(0.06, 1 - k * 0.95));
            playerArt.root.rotation += dt * 12;
            playerArt.root.alpha = 1 - k * 0.75;
            player.moving = false;
            if (sinkT <= 0) {
                sinkT = 0;
                player.x = sinkDest.x;
                player.y = sinkDest.y;
                ptrActive = false;
                playerArt.root.position.set(player.x, player.y);
                playerArt.root.scale.set(1);
                playerArt.root.rotation = 0;
                playerArt.root.alpha = 1;
                invuln = 1.3;
                sfx.popOut();
                burst(player.x, player.y, 10, 0xffffff, 150, 5, 0.45);
                floatText(player.x, player.y - 48, 'PHEW!', 0x9fe7ff, 24);
            }
        } else if (active) {
            movePlayer(dt, t);
        } else {
            player.moving = false;
        }

        // ----- portal walk-ins -----
        if (active && portalCd <= 0 && sinkT <= 0 && portals.length > 0) {
            for (const p of portals) {
                const dx = player.x - p.x;
                const dy = player.y - p.y;
                if (dx * dx + dy * dy < 26 * 26) {
                    portalCd = 1.6;
                    sfx.portal();
                    teleportPlayer(p.key);
                    break;
                }
            }
        }

        // pickups keep flying during the clear celebration
        updatePickups(dt);

        // ----- hazards -----
        updateMimics(dt, active, t);
        updateHouse(dt, active);
        if (active) {
            if (runPhase === 'playing' && job.snowballs) {
                ballT -= dt;
                if (ballT <= 0) {
                    ballT = job.snowballs.interval * (0.75 + Math.random() * 0.5);
                    spawnBall(job.snowballs.speed);
                }
            }
            updateBalls(dt);
            if (runPhase === 'playing' && job.traffic) {
                carT -= dt;
                if (carT <= 0) {
                    const lane = Math.random() < 0.5 ? 0 : 1;
                    const edgeY = lane === 0 ? WORLD_H + 72 : -72;
                    const blocked = cars.some((c) => c.lane === lane && Math.abs(c.y - edgeY) < 330);
                    if (blocked) {
                        carT = 0.45;
                    } else {
                        carT = 2.8 + Math.random() * 1.4;
                        spawnCar(lane);
                    }
                }
            }
            updateCars(dt);
        }

        // ----- driveway badges pop in -----
        for (const dws of dwStates.values()) {
            if (!dws.badge || dws.badgeT >= 1) continue;
            dws.badgeT = Math.min(1, dws.badgeT + dt * 4.5);
            dws.badge.scale.set(0.2 + 0.8 * easeOutBack(dws.badgeT));
        }

        if (sinkT <= 0) updatePlayerArt(t);

        updateFx(dt);

        // ----- camera -----
        const wantZoom = big?.state === 'rumble' && big.t > 0.35 ? 1 : 0;
        zoom = clamp(zoom + (wantZoom ? dt / 0.4 : -dt / 0.35), 0, 1);
        if (shake > 0) {
            shake -= dt;
            const amp = 7 * Math.max(0, shake / 0.3);
            placeCamera((Math.random() * 2 - 1) * amp, (Math.random() * 2 - 1) * amp);
        } else {
            placeCamera(0, 0);
        }
    };

    /* ================================================================ */
    /* Input                                                              */
    /* ================================================================ */

    const canvas = app.canvas as HTMLCanvasElement;
    canvas.style.touchAction = 'none';

    function toWorld(e: PointerEvent): { x: number; y: number } {
        const r = canvas.getBoundingClientRect();
        const s = r.width / WORLD_W || 1;
        return {
            x: ((e.clientX - r.left) / s - world.x) / world.scale.x,
            y: ((e.clientY - r.top) / s - world.y) / world.scale.y,
        };
    }

    const onDown = (e: PointerEvent): void => {
        sfx.unlock();
        const st = store.get();
        if (st.overlay !== 'none' || st.paused || runPhase === 'done' || runPhase === 'clearing' || sinkT > 0) return;
        const p = toWorld(e);
        ptrActive = true;
        ptrX = p.x;
        ptrY = p.y;
        ptrId = e.pointerId;
        try {
            canvas.setPointerCapture(e.pointerId);
        } catch {
            /* ignore */
        }
    };
    const onMove = (e: PointerEvent): void => {
        // Re-arm on every move: the target is dropped when the player reaches it
        // (or gets hit), and a held finger must keep steering after that.
        if (e.pointerId !== ptrId || sinkT > 0) return;
        const p = toWorld(e);
        ptrActive = true;
        ptrX = p.x;
        ptrY = p.y;
    };
    const onUp = (e: PointerEvent): void => {
        if (e.pointerId === ptrId) {
            ptrActive = false;
            ptrId = -1;
        }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    const onKeyDown = (e: KeyboardEvent): void => {
        const st = store.get();
        if (e.code === 'Escape' && !e.repeat) {
            if (st.phase === 'playing') {
                if (st.overlay === 'none') setOverlay('paused');
                else if (st.overlay === 'paused') setOverlay('none');
                else if (st.overlay === 'journal' || st.overlay === 'shop') closeOverlay();
            }
            return;
        }
        if (MOVE_KEYS.has(e.code) && st.phase === 'playing' && st.overlay === 'none') e.preventDefault();
        if (st.phase !== 'playing' || st.overlay !== 'none' || st.paused) return;
        keys.add(e.code);
        sfx.unlock();
    };
    const onKeyUp = (e: KeyboardEvent): void => {
        keys.delete(e.code);
    };
    const onBlur = (): void => {
        keys.clear();
        ptrActive = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    /* ================================================================ */
    /* Mount                                                              */
    /* ================================================================ */

    const offResize = stage.onResize(applyResize);
    applyResize();
    app.ticker.add(tick);
    setSceneHandle({ startJob });
    startJob(store.get().jobId);

    // Dev server only (stripped from builds): lets scripts/bot.mjs play jobs
    // faster than real time by stepping the simulation itself.
    if (import.meta.env.DEV) {
        (window as unknown as Record<string, unknown>).__sor = {
            store,
            startJob,
            step: (ms: number) => tick({ deltaMS: ms } as Ticker),
            steer: (x: number, y: number) => {
                ptrActive = true;
                ptrX = x;
                ptrY = y;
            },
            snap: () => ({
                phase: runPhase,
                timeLeft,
                hearts,
                tips,
                player: { x: player.x, y: player.y },
                cells: cells.filter((c) => !c.cleared).map((c) => ({ x: c.x, y: c.y })),
                mimics: mimics.map((m) => ({ x: m.x, y: m.y, state: m.state })),
                house: big && { x: big.x, y: big.y, state: big.state, hp: big.hp },
                houseAt: job.houseAt,
                layout: JSON.stringify(job.waves),
            }),
        };
    }

    return {
        destroy(): void {
            disposed = true;
            setSceneHandle(null);
            app.ticker.remove(tick);
            offResize();
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('pointerup', onUp);
            canvas.removeEventListener('pointercancel', onUp);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
            bgLayer.destroy();
            world.destroy({ children: true });
        },
    };
}
