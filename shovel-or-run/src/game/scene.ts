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
    multiplier,
    previousDay,
    shuffledJob,
    tuning,
    type DwRect,
    type HazardType,
    type JobDef,
    type PowerId,
} from './content.ts';
import { AREAS, areaOfJob, houseLevels, houseOfDw, newestArea, syncUnlocks, wakingHouse } from './town.ts';
import { store, setOverlay, closeOverlay, buyHouse, buyUpgrade, type HitReason, type JobResult } from '../state/store.ts';
import { setSceneHandle } from './bridge.ts';
import { createSurprises } from './surprises.ts';
import { sfx } from './audio.ts';
import { iconSvg } from './icons.ts';
import { writeSave, type SaveData } from './save.ts';
import { track, funnel, submitScore } from './telemetry.ts';
import { buzz, today } from './host.ts';
import {
    CAR_COLORS,
    GAME_FONT,
    INK,
    MINT,
    drawHouseFace,
    drawMimicFace,
    makeBulbs,
    makeCar,
    makeCrystals,
    makeDrift,
    makeHouse,
    makeHouseMimic,
    makeLamp,
    makeLogs,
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
type RunPhase = 'intro' | 'playing' | 'clearing' | 'done';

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

/** Each area's own light: village by day, Frostwood at sunset, Crystal Heights at night. */
interface Theme {
    above: number;
    below: number;
    ground: [number, number, number, number];
    shade: number;
    /** opacity of the soft white drifts */
    drift: number;
    kerb: number;
    bank: number;
    road: number;
    roadLit: number;
}

const THEMES: Theme[] = [
    { above: 0xe8f3fb, below: 0xc5dbf0, ground: [0xe9f3fb, 0xdfedf9, 0xd7e8f6, 0xcfe2f3], shade: 0x9fc0e0, drift: 0.55, kerb: 0xc2d9ec, bank: 0xf1f8fe, road: 0x4b5a7b, roadLit: 0x56678c },
    { above: 0xffe9dc, below: 0xcdbad6, ground: [0xfdeae0, 0xf6dfe0, 0xeccfdc, 0xdcc3d9], shade: 0xc79fc0, drift: 0.5, kerb: 0xdcc0d2, bank: 0xfff6f2, road: 0x5d4f70, roadLit: 0x6d5c82 },
    { above: 0x7d8fd0, below: 0x5468ad, ground: [0x8b9fd9, 0x7f94d2, 0x7288c9, 0x667bbd], shade: 0x45589c, drift: 0.24, kerb: 0x8fa3dc, bank: 0xd3defa, road: 0x343d6b, roadLit: 0x404a7d },
];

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
    hazard: HazardType | null;
    power: PowerId | null;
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
    gold: boolean;
    hp: number;
}

/** A house that woke up when its driveway was cleared. */
interface BigHouse {
    pips: Graphics;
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
    maxHp: number;
    /** art and reach scale */
    size: number;
    /** coins for beating it, on top of the score */
    reward: number;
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

interface Callout {
    node: Text;
    y: number;
    age: number;
    ttl: number;
    /** higher outranks lower while on screen */
    rank: number;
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
    const surpriseLayer = new Container();
    const bigLayer = new Container();
    const flakeLayer = new Container();
    const playerLayer = new Container();
    const partLayer = new Container();
    const floatLayer = new Container();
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
        surpriseLayer,
        bigLayer,
        playerLayer,
        partLayer,
        flakeLayer,
        floatLayer
    );

    /* ---------------- persistent art ---------------- */
    const playerArt: PlayerArt = makePlayer();
    playerLayer.addChild(playerArt.root);
    const comboBar = new Graphics();
    comboBar.visible = false;
    playerLayer.addChild(comboBar);
    const bubble = new Graphics();
    bubble.circle(0, 0, 46).fill({ color: 0x9fe7ff, alpha: 0.28 }).stroke({ width: 4, color: 0x5cb8ec, alpha: 0.9 });
    bubble.ellipse(-18, -24, 11, 6).fill({ color: 0xffffff, alpha: 0.7 });
    bubble.visible = false;
    playerLayer.addChild(bubble);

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
    let staticHouses: Container[] = [];
    let area = 0;
    /** what the static world was last built for */
    let builtKey = '';
    /** coins from grateful (or beaten) fine houses: paid out, but not score */
    let extra = 0;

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
    let callout: Callout | null = null;

    let foundRun: string[] = [];
    let newRun: string[] = [];


    /* ---------------- goblins, gifts, power-ups ---------------- */
    const surprises = createSurprises({
        layer: surpriseLayer,
        player,
        burst,
        say,
        free: (x, y, r) => collideHouses(clamp(x, X_MIN, X_MAX), clamp(y, Y_MIN + 20, Y_MAX - 20), r, big?.index ?? -1),
        coins: () => tips + extra,
        addCoins: (n) => {
            extra += n;
            patchRun();
        },
        bonked: (x, y) => {
            countBonk(x, y);
            patchRun();
        },
        houseAwake: houseBusy,
        away: () => sinkT > 0,
        settled: checkStreet,
        powersChanged: (powers) => store.patch({ powers }),
    });

    /** Score for the player. Double coins pays the second half outside the score. */
    function earn(n: number): void {
        tips += n;
        if (surprises.active('double')) extra += n;
    }

    /** The parts every bonk shares: combo, score, impact. */
    function countBonk(x: number, y: number): void {
        combo += 2;
        comboT = tuning(store.get().save.upgrades).comboWindow;
        if (combo > bestCombo) bestCombo = combo;
        earn(80 * multiplier(combo));
        burst(x, y, 16, 0xffffff, 230, 6, 0.55);
        burst(x, y, 8, 0xffe08a, 190, 5, 0.5);
        sfx.bonk();
        buzz('heavy');
        slowT = 0.1;
        shake = 0.3;
        say(x, y - 50, 'Bonk!', 0xffe08a, 36, 2);
    }

    /* ---------------- static world ---------------- */
    /** The street as the player has built it. Rebuilt only when that changed. */
    function buildStaticWorld(): void {
        const save = store.get().save;
        const key = `${area}:${JSON.stringify(save.houses[area])}`;
        if (key === builtKey) return;
        builtKey = key;
        const th = THEMES[area];
        const built = houseLevels(save, area);
        bgLayer.clear();
        clearContainer(groundLayer);
        clearContainer(staticLayer);
        staticHouses = [];
        // background that fills the letterbox margins on tall phones
        bgLayer.rect(0, -900, WORLD_W, WORLD_H + 1800).fill(th.ground[1]);
        bgLayer.rect(0, -900, WORLD_W, 900).fill(th.above);
        bgLayer.rect(0, WORLD_H, WORLD_W, 900).fill(th.below);

        const gg = new Graphics();
        gg.rect(0, 0, WORLD_W, 360).fill(th.ground[0]);
        gg.rect(0, 360, WORLD_W, 360).fill(th.ground[1]);
        gg.rect(0, 720, WORLD_W, 360).fill(th.ground[2]);
        gg.rect(0, 1080, WORLD_W, 200).fill(th.ground[3]);

        // soft snow drifts
        const drifts: [number, number, number, number][] = [
            [62, 388, 108, 42], [662, 656, 110, 44], [74, 930, 100, 40], [648, 1206, 112, 42],
            [360, 118, 126, 32], [190, 660, 38, 13], [520, 930, 34, 12], [646, 392, 38, 14],
        ];
        for (const [dx, dy, rx, ry] of drifts) {
            gg.ellipse(dx, dy + 4, rx, ry).fill({ color: th.shade, alpha: 0.25 });
            gg.ellipse(dx, dy, rx, ry).fill({ color: 0xffffff, alpha: th.drift });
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
        gg.rect(278, 0, 164, WORLD_H).fill(th.kerb);
        gg.rect(286, 0, 148, WORLD_H).fill(th.road);
        gg.rect(288, 0, 70, WORLD_H).fill({ color: th.roadLit, alpha: 0.55 });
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
        gg.rect(266, 0, 16, WORLD_H).fill(th.bank);
        gg.rect(438, 0, 16, WORLD_H).fill(th.bank);
        for (let y = 18; y < WORLD_H + 30; y += 56) {
            gg.circle(274, y + rnd() * 8, 12 + rnd() * 3).fill(th.bank);
            gg.circle(446, y + 14 + rnd() * 8, 12 + rnd() * 3).fill(th.bank);
        }
        // snowy edges top and bottom
        gg.ellipse(360, -44, 440, 76).fill(th.bank);
        gg.ellipse(360, WORLD_H + 44, 440, 72).fill(th.bank);
        groundLayer.addChild(gg);

        // houses
        for (const side of ['L', 'R'] as const) {
            for (let row = 0; row < 4; row++) {
                const h = makeHouse(area, staticHouses.length, save.houses[area][staticHouses.length]);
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
            if (built >= 12) {
                const bulbs = makeBulbs(ps);
                bulbs.position.set(px, py);
                staticLayer.addChild(bulbs);
            }
        }

        // lamps light up the kerb once the street is worth looking at
        if (built >= 5) {
            for (const ly of [420, 690, 960]) {
                for (const lx of [250, 470]) {
                    const lamp = makeLamp(area === 2);
                    lamp.position.set(lx, ly);
                    staticLayer.addChild(lamp);
                }
            }
        }

        // snowmen, logs or crystals + drifts for cosiness (kept out of the driveways and spawn spots)
        const snowmen: [number, number][] = [
            [114, 396], [606, 398], [114, 662], [606, 662], [120, 1192], [604, 1194],
        ];
        for (const [sx, sy] of snowmen) {
            const s = area === 0 ? makeSnowman() : area === 1 ? makeLogs() : makeCrystals();
            s.position.set(sx, area === 0 ? sy : sy + 30);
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
        // tall roofs reach over the yard behind them
        for (const h of staticHouses) staticLayer.addChild(h);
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

        area = id === DAILY_ID ? newestArea(store.get().save) : areaOfJob(id);
        buildStaticWorld();

        // wipe everything dynamic
        clearContainer(jobLayer);
        clearContainer(snowLayer);
        clearContainer(groundFxLayer);
        clearContainer(pickupLayer);
        clearContainer(carLayer);
        clearContainer(ballLayer);
        clearContainer(mimicLayer);
        clearContainer(bigLayer);
        surprises.reset();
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
        callout = null;
        dwStates = new Map();
        cells = [];
        mimics = [];
        pickups = [];
        portals = [];
        balls = [];
        cars = [];
        foundRun = [];
        newRun = [];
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
        extra = 0;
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

        say(WORLD_W / 2, 655, job.name, 0xffffff, 52, 0, 1.4);

        store.patch({
            jobId: id,
            jobName: job.name,
            runSeq: store.get().runSeq + 1,
            timeLeft: lastSec,
            drivewaysCleared: 0,
            drivewaysTotal: totalDws,
            hearts,
            maxHearts,
            tips: 0,
            combo: 0,
            foundThisRun: 0,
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
        const specials = new Map<string, { item?: string; hazard?: HazardType; power?: PowerId }>();
        for (const it of job.waves[w].items) {
            const k = `${it.dw}:${it.cell}`;
            specials.set(k, { ...(specials.get(k) ?? {}), item: it.item });
        }
        for (const hz of job.waves[w].hazards) {
            const k = `${hz.dw}:${hz.cell}`;
            specials.set(k, { ...(specials.get(k) ?? {}), hazard: hz.type, power: hz.power });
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
                    power: sp?.power ?? null,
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
            const art = makeMimic(!!hz.gold);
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
                gold: !!hz.gold,
                hp: hz.gold ? 2 : 1,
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
        say(WORLD_W / 2, 655, 'More snow!', 0x9fe7ff, 54, 3, 1.1);
    }

    /* ================================================================ */
    /* Feedback: particles and callouts                                  */
    /* ================================================================ */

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

    /**
     * The ONLY in-world text. One slot, so words can never pile up: a more
     * important callout replaces the current one, a lesser one is dropped.
     */
    function say(x: number, y: number, str: string, color: number, size: number, rank: number, ttl = 0.85): void {
        if (callout && callout.rank > rank) return;
        callout?.node.destroy();
        const node = new Text({
            text: str,
            style: {
                fontFamily: GAME_FONT,
                fontSize: size,
                fontWeight: '700',
                fill: color,
                stroke: { color: INK, width: Math.max(5, size * 0.22), join: 'round' },
            },
        });
        node.anchor.set(0.5);
        const half = node.width / 2 + 12;
        const at = clamp(x, half, WORLD_W - half);
        node.position.set(at, Math.max(150, y));
        floatLayer.addChild(node);
        callout = { node, y: node.y, age: 0, ttl, rank };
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
        if (callout) {
            callout.age += dt;
            const k = callout.age / callout.ttl;
            callout.node.y = callout.y - (1 - (1 - k) * (1 - k)) * 18;
            callout.node.alpha = k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25);
            callout.node.scale.set(k < 0.15 ? 0.7 + (k / 0.15) * 0.4 : Math.max(1, 1.1 - (k - 0.15)));
            if (k >= 1) {
                callout.node.destroy();
                callout = null;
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
        store.patch({ tips: tips + extra, combo, drivewaysCleared: clearedCount, foundThisRun: foundRun.length });
    }

    /* ================================================================ */
    /* Pickups (weird things)                                             */
    /* ================================================================ */

    function spawnPickup(x: number, y: number, itemId: string): void {
        const c = new Container();
        c.addChild(new Graphics().svg(iconSvg(itemId)));
        c.pivot.set(24, 24);
        c.position.set(x, y);
        c.scale.set(0.2);
        pickupLayer.addChild(c);
        pickups.push({ c, x, y, itemId, t: 0, phase: 0 });
        sfx.popOut();
    }

    function collectItem(itemId: string): void {
        const def = itemById(itemId);
        const gain = 100;
        earn(gain);
        foundRun.push(itemId);
        const save = store.get().save;
        const isNew = !save.found.includes(itemId);
        if (isNew) {
            const nextSave: SaveData = { ...save, found: [...save.found, itemId] };
            writeSave(nextSave);
            store.patch({ save: nextSave });
            say(player.x, player.y - 62, def.name, 0xffffff, 30, 1);
            sfx.newItem();
            if (!newRun.includes(itemId)) newRun.push(itemId);
            track('item_found', { id: itemId, first: 1, job: job.id });
            if (nextSave.found.length === 1) funnel(3, 'first_weird_thing_found', 3);
        } else {
            sfx.pickup();
        }
        patchRun();
    }

    function updatePickups(dt: number): void {
        for (let i = pickups.length - 1; i >= 0; i--) {
            const p = pickups[i];
            p.t += dt;
            if (p.phase === 0) {
                const k = Math.min(1, p.t / 0.38);
                p.c.y = p.y - easeOutBack(k) * 44;
                p.c.scale.set(Math.min(1.5, 0.2 + 1.2 * easeOutBack(k)));
                if (k >= 1) {
                    p.phase = 1;
                    p.t = 0;
                }
            } else {
                const k = clamp((p.t - 0.35) / 0.25, 0, 1); // hangs a beat so you see what it is
                const ek = k * k;
                p.c.x = p.x + (player.x - p.x) * ek;
                p.c.y = p.y - 44 + (player.y + 32 - p.y) * ek;
                p.c.scale.set(1.4 - 1 * ek);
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
    }

    function wakeMimic(m: Mimic): void {
        m.state = 'waking';
        m.t = 0.5;
        m.hitCd = 0.6;
        drawMimicFace(m.art.face, 'awake');
        sfx.wake();
        shake = 0.2;
        say(m.x, m.y - 56, job.gentle ? 'Bonk it!' : '!', 0xffb23e, job.gentle ? 36 : 46, 1);
        if (m.cell && !m.cell.cleared) clearCell(m.cell, tuning(store.get().save.upgrades));
    }

    function bonkMimic(m: Mimic): void {
        m.hp -= 1;
        countBonk(m.x, m.y);
        if (m.hp > 0) {
            // Golden ones take two: knocked back, then it comes again.
            const d = Math.hypot(m.x - player.x, m.y - player.y) || 1;
            m.x = clamp(m.x + ((m.x - player.x) / d) * 70, 30, WORLD_W - 30);
            m.y = clamp(m.y + ((m.y - player.y) / d) * 70, Y_MIN, Y_MAX);
            m.root.position.set(m.x, m.y);
            m.state = 'waking';
            m.t = 0.55;
        } else {
            m.state = 'gone';
            m.root.visible = false;
            drawMimicFace(m.art.face, 'dizzy');
            if (m.gold) {
                extra += 400 * (area + 1);
                burst(m.x, m.y, 34, 0xffc93e, 300, 8, 0.95);
                sfx.newItem();
                surprises.dropGift(m.x, m.y, (['super', 'double', 'shield'] as const)[(m.cell?.idx ?? 0) % 3]);
                track('golden_mimic', { job: job.id });
            }
        }
        patchRun();
    }

    /* ---------------- the house wakes up ---------------- */

    /** True while an awake house still has to be dealt with. */
    function houseBusy(): boolean {
        return big !== null && (big.state === 'rumble' || big.state === 'chase' || big.state === 'stun');
    }

    function wakeHouse(dw: DwState): void {
        const homes = store.get().save.houses[area];
        let index = houseOfDw(dw.rect.key);
        // The daily is the same fight for everyone; elsewhere it is always the
        // finest house on the street that takes offence (ties: the nearest).
        const daily = job.dayKey !== null;
        if (!daily) {
            for (const key of job.dws) {
                const i = houseOfDw(key);
                if (homes[i].level > homes[index].level) index = i;
            }
        }
        const { hp, size, reward } = wakingHouse(daily ? 0 : homes[index].level);
        const r = HOUSE_RECTS[index];
        const art = makeHouseMimic(area, index, homes[index]);
        art.root.scale.set(size);
        const x = r.x + r.w / 2;
        const y = r.y + r.h / 2;
        art.root.position.set(x, y);
        art.feet.visible = false;
        bigLayer.addChild(art.root);
        const pips = new Graphics();
        pips.y = 92;
        art.root.addChild(pips);
        staticHouses[index].visible = false;
        // the bare patch it leaves behind
        const patch = new Graphics();
        patch.roundRect(r.x + 4, r.y + 14, r.w - 8, r.h - 14, 14).fill(0xaebfce);
        patch.roundRect(r.x + 12, r.y + 24, r.w - 24, r.h - 34, 10).fill(0x9aacbd);
        jobLayer.addChild(patch);
        big = {
            art, pips, index, homeX: x, homeY: y, x, y,
            state: 'rumble', t: 1.25, stamina: job.gentle ? 7.5 : 9.5, hp, maxHp: hp, size, reward, hitCd: 0, hop: 0,
        };
        drawPips(big);
        surprises.scare();
        houseOutcome = 'chased';
        zoomX = x;
        zoomY = y;
        slowT = 0.35;
        shake = 0.3;
        sfx.roar();
        buzz('heavy');
        say(WORLD_W / 2, y, 'Run!', 0xff8a5c, 58, 3, 1.3);
        track('house_awake', { job: job.id, level: homes[index].level });
    }

    /** Bonks left, as dots under it. */
    function drawPips(b: BigHouse): void {
        b.pips.clear();
        for (let i = 0; i < b.maxHp; i++) {
            b.pips.circle((i - (b.maxHp - 1) / 2) * 22, 0, 8).fill(i < b.hp ? 0xff5c6c : 0xffffff).stroke({ width: 3, color: INK });
        }
    }

    /** The house is done with you: let the job wrap up if the street is clear. */
    function settleHouse(state: 'dizzy' | 'home', t: number): void {
        if (!big) return;
        big.state = state;
        big.t = t;
        big.pips.visible = false;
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
        earn(gain);
        if (win) extra += b.reward;
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        const d = Math.hypot(dx, dy) || 1;
        b.x = clamp(b.x + (dx / d) * 70, 76, WORLD_W - 76);
        b.y = clamp(b.y + (dy / d) * 70, 200, WORLD_H - 80);
        burst(b.x, b.y, 18, 0xffffff, 280, 8, 0.6);
        burst(b.x, b.y, win && b.reward > 0 ? 26 : 8, 0xffc93e, 260, 7, win ? 0.8 : 0.5);
        sfx.bonk();
        sfx.stomp();
        buzz(win ? 'success' : 'heavy');
        slowT = win ? 0.4 : 0.12;
        shake = 0.34;
        say(b.x, b.y - 104, 'Bonk!', 0xffe08a, win ? 60 : 42, 3);
        drawPips(b);
        patchRun();
        if (win) {
            houseOutcome = 'bonked';
            spawnPickup(clamp(b.x, 60, WORLD_W - 60), b.y + 40, 'doorbell');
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
            if (Math.abs(dx) < 72 * b.size && Math.abs(dy) < 66 * b.size && hurt('house', b.x, b.y)) {
                sfx.chomp();
                b.state = 'stun';
                b.t = 1.3;
            } else if (b.stamina <= 0) {
                earn(60);
                patchRun();
                say(b.x, b.y - 104, 'Escaped!', MINT, 42, 3);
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
        if (surprises.active('shield')) {
            // Bounces off: whatever hit us reacts as if it had landed.
            invuln = 0.6;
            shake = 0.15;
            sfx.popOut();
            burst(player.x, player.y, 12, 0x9fe7ff, 240, 6, 0.45);
            return true;
        }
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
        say(player.x, player.y - 58, 'Ouch!', 0xff6b6b, 34, 2);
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
        surprises.swing(tx, ty, r);
        for (const m of mimics) {
            if (m.state !== 'chasing') continue;
            const dx = m.x - tx;
            const dy = m.y - ty;
            const rr = r + 16;
            if (dx * dx + dy * dy <= rr * rr) bonkMimic(m);
        }
        if (big && big.state === 'chase' && big.hitCd <= 0) {
            if (Math.abs(big.x - tx) < 62 * big.size + r * 0.6 && Math.abs(big.y - ty) < 54 * big.size + r * 0.6) bonkHouse(big, t);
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
        earn(gain);
        burst(c.x, c.y, 3, 0xffffff, 130, 5, 0.42);
        spray(c.x, c.y);
        sfx.crunch(combo);
        if (mult > multiplier(combo - 1)) {
            sfx.comboUp(combo);
            say(player.x, player.y - 62, `x${mult}`, multColor(mult), 42, 1);
        }
        patchRun();

        if (c.itemId) spawnPickup(c.x, c.y, c.itemId);
        if (c.hazard === 'gift') surprises.dropGift(c.x, c.y, c.power ?? 'super');
        else if (c.hazard === 'goblin') surprises.hideGoblin(c.x, c.y);
        if (c.hazard === 'sinkhole') triggerSinkhole(c, t);
        else if (c.hazard === 'portal') openPortal(c);

        if (c.dw.remaining <= 0 && !c.dw.done) completeDriveway(c.dw);
    }

    function completeDriveway(dw: DwState): void {
        dw.done = true;
        clearedCount += 1;
        const bonus = 40 + 15 * multiplier(combo);
        earn(bonus);
        const home = houseOfDw(dw.rect.key);
        const level = store.get().save.houses[area][home].level;
        if (level > 0) {
            extra += AREAS[area].thanks * level;
            const r = HOUSE_RECTS[home];
            burst(r.x + r.w / 2, r.y + r.h - 20, 4 + level * 4, 0xffc93e, 210, 7, 0.75);
        }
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
        if (clearedCount === job.houseAt) wakeHouse(dw);

        checkStreet();
    }

    /** Called whenever a driveway is finished or a house settles down. */
    function checkStreet(): void {
        if (houseBusy()) return;
        if (clearedCount >= totalDws) {
            // the clock has stopped: finish chasing first
            if (!surprises.busy()) celebrate();
        } else if (clearedCount === (wave + 1) * job.dws.length) nextSnowfall();
    }

    function celebrate(): void {
        runPhase = 'clearing';
        clearDelay = 1.25;
        ptrActive = false;
        burst(360, 620, 40, 0xffffff, 330, 8, 0.95);
        burst(360, 620, 20, 0xffb23e, 290, 7, 0.9);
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
        // A lost job still pays half: never a wasted run, never the best plan.
        const coins = success ? Math.max(0, total + extra) + streakBonus : Math.round(Math.max(0, total + extra) / 2);
        const nextSave: SaveData = syncUnlocks({
            ...save,
            wallet: save.wallet + coins,
            currentJob: dayKey ? save.currentJob : job.id,
            stars: success && !dayKey ? { ...save.stars, [String(job.id)]: Math.max(prevStars, stars) } : { ...save.stars },
            best: isNewBest && !dayKey ? { ...save.best, [String(job.id)]: total } : { ...save.best },
            found: save.found.slice(),
            totalTips: save.totalTips + coins,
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
        });
        // null when the next street has to be earned in town first
        const nextJobId = !dayKey && job.id < JOBS.length && nextSave.unlocked > job.id ? job.id + 1 : null;
        const newUnlocked = nextSave.unlocked > save.unlocked;
        if (success && nextJobId !== null) nextSave.currentJob = nextJobId;
        writeSave(nextSave);

        const foundThisRun = foundRun.filter((id, i) => foundRun.indexOf(id) === i);
        const elapsed = Math.max(1, job.time - Math.max(0, timeLeft));
        const result: JobResult = {
            jobId: job.id,
            jobName: job.name,
            success,
            reason,
            tips,
            clearBonus: timeBonus,
            total,
            coins,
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
            tips: tips + extra,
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
            const sp = t.walkSpeed * (digT > 0 && !surprises.active('super') ? DIG_DRAG : 1);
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
        playerArt.shovel.scale.set(surprises.active('super') ? 1.6 : 1);
        bubble.visible = surprises.active('shield');
        bubble.position.set(player.x, player.y - 6);
        bubble.scale.set(1 + Math.sin(clock * 5) * 0.04);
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
            if (m.gold && Math.random() < dt * 4) burst(m.x, m.y - 12, 1, 0xffe08a, 90, 5, 0.7);
            if (m.state === 'hidden') {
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
                const sp = job.gentle ? 100 : (150 + job.id * 4) * (m.gold ? 1.15 : 1);
                if (d > 8) {
                    m.x = clamp(m.x + (dx / d) * sp * dt, 30, WORLD_W - 30);
                    m.y = clamp(m.y + (dy / d) * sp * dt, Y_MIN, Y_MAX);
                }
                m.root.position.set(m.x, m.y);
                m.wob += dt * 14;
                m.root.rotation = Math.sin(m.wob) * 0.14;
                if (d < 30 + PLAYER_R && sinkT <= 0 && m.hitCd <= 0) {
                    if (hurt('chomp', m.x, m.y)) {
                        sfx.chomp();
                        m.state = 'cooling';
                        m.t = 3.0;
                        m.root.rotation = 0;
                        m.root.scale.set(1.06, 0.9);
                        drawMimicFace(m.art.face, 'hidden');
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
        if (surprises.active('super')) t.scoopRadius *= 1.55;
        if (t.maxHearts !== maxHearts) {
            const d = t.maxHearts - maxHearts;
            maxHearts = t.maxHearts;
            if (d > 0) hearts = Math.min(maxHearts, hearts + d);
            else hearts = Math.min(hearts, maxHearts);
            store.patch({ hearts, maxHearts });
        }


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
        if (active) surprises.update(dt);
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
            buyHouse,
            buyUpgrade,
            surprises,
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
                mimics: mimics.map((m) => ({ x: m.x, y: m.y, state: m.state, gold: m.gold, hp: m.hp })),
                ...surprises.snap(),
                golds: mimics.filter((m) => m.gold).length,
                house: big && { x: big.x, y: big.y, state: big.state, hp: big.hp, index: big.index },
                area,
                extra,
                houseAt: job.houseAt,
                callouts: floatLayer.children.length,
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
