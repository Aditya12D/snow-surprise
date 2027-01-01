/**
 * Procedural art for "Shovel or Run!" — every sprite is drawn with Pixi
 * Graphics so the game ships with zero image assets. All geometry is in
 * design units (see stage.ts); anchors are centred unless noted.
 */
import { Container, Graphics } from 'pixi.js';

import { PAINT, houseSvg } from './houses.ts';
import type { HouseSave } from './town.ts';

export const GAME_FONT = '"Fredoka Variable", "Fredoka", "Nunito Variable", ui-rounded, system-ui, sans-serif';

export const INK = 0x17223b;
export const INK_SOFT = 0x3b4a6b;
export const SNOW = 0xffffff;
export const SNOW_SHADE = 0xcfe2f4;
export const AMBER = 0xffb23e;
export const MINT = 0x7df2c0;
export const CORAL = 0xff6b6b;

/* ------------------------------------------------------------------ */
/* Palette sets                                                        */
/* ------------------------------------------------------------------ */

export const CAR_COLORS: { body: number; dark: number }[] = [
    { body: 0xe86f60, dark: 0xb84a42 },
    { body: 0x53a9e0, dark: 0x3579ad },
    { body: 0xf0b24a, dark: 0xc48628 },
    { body: 0x63b49a, dark: 0x3d8a73 },
    { body: 0xe6edf6, dark: 0xa9b8cf },
    { body: 0x8f7ad8, dark: 0x6551ad },
];

/* ------------------------------------------------------------------ */
/* Houses                                                              */
/* ------------------------------------------------------------------ */

/** A house on its plot: origin is the plot's top-left corner (144 wide, ground at y = 122). */
export function makeHouse(area: number, index: number, house: HouseSave): Container {
    const c = new Container();
    const g = new Graphics().svg(houseSvg(area, house.level, house.paint));
    // Neighbours are mirrored, so a street of equals still looks varied.
    if (index % 2 === 1) {
        g.scale.x = -1;
        g.x = 144;
    }
    c.addChild(g);
    return c;
}

export type HouseFace = 'awake' | 'dizzy' | 'sleepy';

export interface HouseMimicArt {
    root: Container;
    /** hops and squashes; its origin is the house's centre */
    body: Container;
    feet: Graphics;
    face: Graphics;
}

/** The house that wakes up. Same house, but with boots and opinions. */
export function makeHouseMimic(area: number, index: number, look: HouseSave): HouseMimicArt {
    const root = new Container();
    const shadow = new Graphics().ellipse(0, 66, 78, 20).fill({ color: INK, alpha: 0.22 });
    const feet = new Graphics();
    for (const fx of [-36, 36]) {
        feet.roundRect(fx - 9, 48, 18, 24, 6).fill(PAINT[look.paint].dark);
        feet.roundRect(fx - 20, 64, 40, 17, 8).fill(INK);
        feet.roundRect(fx - 20, 62, 40, 7, 3.5).fill(SNOW);
    }
    const body = new Container();
    const house = makeHouse(area, index, look);
    house.position.set(-72, -63);
    const face = new Graphics();
    body.addChild(house, face);
    root.addChild(shadow, feet, body);
    drawHouseFace(face, 'awake');
    return { root, body, feet, face };
}

export function drawHouseFace(g: Graphics, mode: HouseFace): void {
    g.clear();
    for (const ex of [-32, 32]) {
        if (mode === 'awake') {
            g.circle(ex, -16, 22).fill(0xfff6c9).stroke({ width: 5, color: INK });
            g.circle(ex * 0.88, -12, 9).fill(INK);
            g.circle(ex * 0.88 + 3, -16, 3).fill(SNOW);
            const inner = Math.sign(ex) * 10;
            g.moveTo(ex + Math.sign(ex) * 22, -46).lineTo(inner, -30).stroke({ width: 9, color: INK, cap: 'round' });
        } else if (mode === 'dizzy') {
            g.circle(ex, -16, 22).fill(SNOW).stroke({ width: 5, color: INK });
            g.moveTo(ex - 9, -25).lineTo(ex + 9, -7).stroke({ width: 5, color: INK, cap: 'round' });
            g.moveTo(ex + 9, -25).lineTo(ex - 9, -7).stroke({ width: 5, color: INK, cap: 'round' });
        } else {
            g.moveTo(ex - 15, -14).quadraticCurveTo(ex, 2, ex + 15, -14).stroke({ width: 6, color: INK, cap: 'round' });
        }
    }
    if (mode === 'awake') {
        g.roundRect(-50, 20, 100, 40, 14).fill(0x5a1f2e).stroke({ width: 5, color: INK });
        g.ellipse(0, 54, 24, 7).fill(CORAL);
        for (let i = 0; i < 5; i++) {
            const tx = -42 + i * 17;
            g.poly([tx, 22, tx + 16, 22, tx + 8, 39]).fill(SNOW);
        }
        for (let i = 0; i < 3; i++) {
            const tx = -27 + i * 19;
            g.poly([tx, 58, tx + 15, 58, tx + 7.5, 45]).fill(SNOW);
        }
    } else {
        g.ellipse(0, 36, 13, mode === 'dizzy' ? 15 : 9).fill(0x5a1f2e).stroke({ width: 5, color: INK });
    }
}

/* ------------------------------------------------------------------ */
/* Trees + decoration                                                  */
/* ------------------------------------------------------------------ */

/** Snowy pine, ~60 × 80 units at scale 1 (ground anchor near y = +40). */
export function makePine(scale: number): Container {
    const c = new Container();
    const g = new Graphics();
    g.ellipse(2, 44, 28, 9).fill({ color: 0x1e325a, alpha: 0.13 });
    g.roundRect(-5, 26, 10, 18, 3).fill(0x7a4b2e);
    g.poly([-30, 32, 30, 32, 0, 0]).fill(0x2f7d5b);
    g.poly([-24, 12, 24, 12, 0, -16]).fill(0x3a8f68);
    g.poly([-17, -6, 17, -6, 0, -34]).fill(0x46a077);
    g.poly([-10, -16, 10, -16, 0, -34]).fill(SNOW);
    g.ellipse(-15, 10, 9, 5).fill({ color: SNOW, alpha: 0.92 });
    g.ellipse(14, 30, 10, 5).fill({ color: SNOW, alpha: 0.9 });
    g.ellipse(12, -2, 7, 4).fill({ color: SNOW, alpha: 0.85 });
    c.addChild(g);
    c.scale.set(scale);
    return c;
}

/** Soft decorative snow drift. */
export function makeDrift(rx: number, ry: number): Graphics {
    const g = new Graphics();
    g.ellipse(0, 4, rx, ry).fill({ color: 0x9fc0e0, alpha: 0.35 });
    g.ellipse(0, 0, rx, ry).fill({ color: SNOW, alpha: 0.85 });
    g.ellipse(-rx * 0.2, -ry * 0.25, rx * 0.55, ry * 0.4).fill({ color: SNOW, alpha: 0.9 });
    return g;
}

/** Street lamp; `night` gives it a bigger glow. Ground anchor at y = 0. */
export function makeLamp(night: boolean): Graphics {
    const g = new Graphics();
    g.ellipse(0, 2, 16, 5).fill({ color: 0x1e325a, alpha: 0.16 });
    g.circle(0, -62, night ? 46 : 26).fill({ color: 0xffe08a, alpha: night ? 0.16 : 0.2 });
    g.circle(0, -62, night ? 28 : 17).fill({ color: 0xffe08a, alpha: 0.28 });
    g.roundRect(-3, -50, 6, 52, 2).fill(0x2a3a5c);
    g.roundRect(-7, -5, 14, 7, 3).fill(0x2a3a5c);
    g.roundRect(-10, -74, 20, 25, 5).fill(0x2a3a5c);
    g.roundRect(-6, -70, 12, 17, 3).fill(0xffe6a0);
    g.roundRect(-13, -80, 26, 9, 4).fill(SNOW);
    return g;
}

/** Coloured bulbs for a pine (same origin and scale as makePine). */
export function makeBulbs(scale: number): Graphics {
    const g = new Graphics();
    const cols = [0xff6b6b, 0xffe08a, 0x7df2c0, 0x9fe7ff];
    const at: [number, number][] = [[-5, -12], [7, -8], [-12, 2], [2, 4], [13, 9], [-17, 24], [-4, 22], [9, 20], [21, 26]];
    at.forEach(([x, y], i) => g.circle(x, y, 3.6).fill(cols[i % 4]));
    g.star(0, -36, 5, 9, 4).fill(0xffd76a);
    g.scale.set(scale);
    return g;
}

/** A cluster of ice crystals. Ground anchor at y = 0. */
export function makeCrystals(): Graphics {
    const g = new Graphics();
    g.ellipse(0, 2, 30, 8).fill({ color: 0x1e325a, alpha: 0.16 });
    for (const [x, w, h, col] of [[-15, 9, 34, 0x9fe7ff], [14, 10, 42, 0xc9b6ff], [-1, 12, 60, 0xbdf0ff]] as const) {
        g.poly([x - w, 0, x - w * 0.8, -h * 0.7, x, -h, x + w * 0.8, -h * 0.62, x + w, 0]).fill(col);
        g.poly([x, 0, x, -h, x + w * 0.8, -h * 0.62, x + w, 0]).fill({ color: 0x4f7fd6, alpha: 0.35 });
    }
    g.ellipse(-14, 1, 16, 5).fill(SNOW);
    g.ellipse(13, 2, 17, 5).fill(SNOW);
    return g;
}

/** Snow-topped log pile. Ground anchor at y = 0. */
export function makeLogs(): Graphics {
    const g = new Graphics();
    g.ellipse(0, 2, 32, 7).fill({ color: 0x1e325a, alpha: 0.16 });
    for (const [x, y] of [[-18, -9], [0, -9], [18, -9], [-9, -24], [9, -24]]) {
        g.circle(x, y, 10).fill(0x7a4b2e);
        g.circle(x, y, 7).fill(0xc99462);
        g.circle(x, y, 3).fill({ color: 0x7a4b2e, alpha: 0.5 });
    }
    g.roundRect(-20, -37, 40, 9, 5).fill(SNOW);
    return g;
}

/** Snowman decoration: ~46 × 62 units. */
export function makeSnowman(): Container {
    const c = new Container();
    const g = new Graphics();
    g.ellipse(2, 28, 26, 8).fill({ color: 0x1e325a, alpha: 0.13 });
    g.circle(0, 12, 20).fill(SNOW_SHADE);
    g.circle(0, 8, 20).fill(SNOW);
    g.circle(0, -14, 14).fill(SNOW_SHADE);
    g.circle(0, -17, 14).fill(SNOW);
    g.circle(-5, -19, 2.2).fill(INK);
    g.circle(5, -19, 2.2).fill(INK);
    g.poly([0, -15, 14, -12, 0, -10]).fill(0xf08a3c);
    g.roundRect(-14, -34, 28, 6, 3).fill(0xc24e45);
    g.roundRect(-11, -46, 22, 16, 4).fill(0xc24e45);
    g.circle(-4, -2, 2.2).fill(INK);
    g.circle(4, 4, 2.2).fill(INK);
    g.circle(-6, 14, 2.2).fill(INK);
    c.addChild(g);
    return c;
}

/* ------------------------------------------------------------------ */
/* Car (top-down, facing +x)                                           */
/* ------------------------------------------------------------------ */

export function makeCar(col: { body: number; dark: number }): Container {
    const c = new Container();
    const g = new Graphics();
    // shadow
    g.roundRect(-44, -15, 96, 46, 14).fill({ color: 0x0d1730, alpha: 0.22 });
    // wheels
    for (const wx of [-28, 26]) {
        g.roundRect(wx, -27, 16, 8, 3).fill(0x1b2233);
        g.roundRect(wx, 19, 16, 8, 3).fill(0x1b2233);
    }
    // body
    g.roundRect(-48, -23, 96, 46, 14).fill(col.dark);
    g.roundRect(-48, -23, 96, 42, 14).fill(col.body);
    // snow dusting on the hood + roof
    g.roundRect(22, -18, 18, 34, 8).fill({ color: SNOW, alpha: 0.35 });
    g.roundRect(-8, -15, 26, 28, 8).fill({ color: SNOW, alpha: 0.8 });
    // windscreens
    g.roundRect(8, -17, 12, 34, 5).fill(0xcfe6fa);
    g.roundRect(-26, -16, 10, 32, 4).fill(0xcfe6fa);
    // headlights + tail lights
    g.circle(42, -15, 4).fill(0xffe9a0);
    g.circle(42, 15, 4).fill(0xffe9a0);
    g.roundRect(-48, -18, 5, 9, 2).fill(0xff5a5a);
    g.roundRect(-48, 9, 5, 9, 2).fill(0xff5a5a);
    c.addChild(g);
    return c;
}

/* ------------------------------------------------------------------ */
/* Player + shovel                                                     */
/* ------------------------------------------------------------------ */

export interface PlayerArt {
    root: Container;
    /** flips horizontally with facing direction */
    body: Container;
    /** rotates around the player to point the shovel */
    shovel: Container;
}

export function makePlayer(): PlayerArt {
    const root = new Container();
    const shadow = new Graphics();
    shadow.ellipse(0, 27, 26, 10).fill({ color: INK, alpha: 0.17 });
    root.addChild(shadow);

    const body = new Container();
    const b = new Graphics();
    // coat
    b.roundRect(-24, 6, 48, 34, 16).fill(0x2a57a3);
    b.roundRect(-24, 1, 48, 34, 16).fill(0x3e7bd6);
    // scarf
    b.roundRect(-21, -1, 42, 11, 5.5).fill(0xff6b6b);
    b.roundRect(9, 5, 11, 20, 5).fill(0xe25058);
    // head
    b.circle(0, -12, 23).fill(0xf2c79e);
    // cheeks
    b.circle(-13, -5, 5).fill({ color: 0xff8f9a, alpha: 0.55 });
    b.circle(13, -5, 5).fill({ color: 0xff8f9a, alpha: 0.55 });
    // eyes
    b.circle(-8, -13, 3.5).fill(0x22304f);
    b.circle(8, -13, 3.5).fill(0x22304f);
    b.circle(-7, -14.2, 1.2).fill(SNOW);
    b.circle(9, -14.2, 1.2).fill(SNOW);
    // smile
    b.moveTo(-6, -3).quadraticCurveTo(0, 3.2, 6, -3).stroke({ width: 3, color: 0x8a3b3b, cap: 'round' });
    // beanie dome + brim + pom
    b.arc(0, -19, 24.5, Math.PI, Math.PI * 2, false).closePath().fill(0xff6b6b);
    b.roundRect(-25, -25, 50, 10, 5).fill(0xe25058);
    b.circle(0, -47, 8.5).fill(0xfff6e5);
    b.circle(-2.5, -49, 2.5).fill(SNOW);
    body.addChild(b);
    root.addChild(body);

    const shovel = new Container();
    const s = new Graphics();
    s.roundRect(6, -7, 9, 14, 3).fill(0x7c4b26);
    s.roundRect(12, -3.5, 42, 7, 3.5).fill(0xa86b3c);
    s.roundRect(47, -13, 29, 28, 9).fill(0x7e93ae);
    s.roundRect(48, -16, 28, 28, 9).fill(0xc9d8ea);
    s.roundRect(56, -11, 11, 8, 4).fill({ color: SNOW, alpha: 0.65 });
    s.roundRect(48, -16, 28, 28, 9).stroke({ width: 2, color: 0x5f7590 });
    shovel.addChild(s);
    root.addChild(shovel);

    return { root, body, shovel };
}

/* ------------------------------------------------------------------ */
/* Mimic                                                               */
/* ------------------------------------------------------------------ */

export type MimicFace = 'hidden' | 'awake' | 'dizzy';

export interface MimicArt {
    root: Container;
    body: Graphics;
    face: Graphics;
}

export function makeMimic(gold = false): MimicArt {
    const root = new Container();
    const [shade, skin, spot] = gold ? [0xe59a1f, 0xffc93e, 0xffe9a0] : [SNOW_SHADE, SNOW, 0xbcd6ee];
    const body = new Graphics();
    body.ellipse(2, 15, 40, 13).fill({ color: INK, alpha: 0.16 });
    body.ellipse(0, 6, 37, 28).fill(shade);
    body.ellipse(0, 0, 36, 27).fill(skin);
    body.ellipse(-11, -11, 15, 8).fill({ color: gold ? 0xffe9a0 : SNOW, alpha: 0.9 });
    body.circle(18, 12, 2.4).fill({ color: spot, alpha: 0.9 });
    body.circle(-21, 13, 2).fill({ color: spot, alpha: 0.9 });
    root.addChild(body);

    const face = new Graphics();
    root.addChild(face);

    return { root, body, face };
}

export function drawMimicFace(g: Graphics, mode: MimicFace): void {
    g.clear();
    if (mode === 'hidden') {
        // sleepy, innocent little face
        g.circle(-11, -2, 3.4).fill(0x22304f);
        g.circle(11, -2, 3.4).fill(0x22304f);
        g.moveTo(-6, 5).quadraticCurveTo(0, 10, 6, 5).stroke({ width: 2.6, color: 0x22304f, cap: 'round' });
        g.ellipse(-21, 4, 6, 3.6).fill({ color: 0xff8f9a, alpha: 0.55 });
        g.ellipse(21, 4, 6, 3.6).fill({ color: 0xff8f9a, alpha: 0.55 });
    } else if (mode === 'awake') {
        for (const ex of [-12, 12]) {
            g.circle(ex, -5, 8.5).fill(SNOW).stroke({ width: 2.6, color: 0x22304f });
        }
        g.circle(-10, -4, 3.8).fill(0x16203f);
        g.circle(14, -4, 3.8).fill(0x16203f);
        // jagged toothy mouth
        g.roundRect(-15, 7, 30, 14, 5).fill(0x3a1b2a).stroke({ width: 2.5, color: 0x22304f });
        g.poly([-12, 8.5, -6, 8.5, -9, 15.5]).fill(SNOW);
        g.poly([-3, 8.5, 3, 8.5, 0, 15.5]).fill(SNOW);
        g.poly([6, 8.5, 12, 8.5, 9, 15.5]).fill(SNOW);
        // angry brows
        g.moveTo(-21, -17).lineTo(-6, -13).stroke({ width: 3, color: 0x22304f, cap: 'round' });
        g.moveTo(21, -17).lineTo(6, -13).stroke({ width: 3, color: 0x22304f, cap: 'round' });
    } else {
        // dizzy X eyes
        for (const ex of [-12, 12]) {
            g.moveTo(ex - 5, -9).lineTo(ex + 5, 1).stroke({ width: 3, color: 0x22304f, cap: 'round' });
            g.moveTo(ex + 5, -9).lineTo(ex - 5, 1).stroke({ width: 3, color: 0x22304f, cap: 'round' });
        }
        g.moveTo(-7, 7).quadraticCurveTo(-3, 3, 0, 7).quadraticCurveTo(3, 11, 7, 7).stroke({
            width: 2.6,
            color: 0x22304f,
            cap: 'round',
        });
    }
}

/* ------------------------------------------------------------------ */
/* Goblin                                                              */
/* ------------------------------------------------------------------ */

export interface GoblinArt {
    /** origin at its feet */
    root: Container;
    /** hops and flips */
    body: Container;
    sack: Graphics;
}

/** A snow goblin: all ears and grin, about as tall as the player. */
export function makeGoblin(): GoblinArt {
    const root = new Container();
    const shadow = new Graphics().ellipse(0, 27, 28, 8).fill({ color: INK, alpha: 0.2 });
    const body = new Container();
    const line = { width: 3, color: INK, join: 'round', cap: 'round' } as const;
    const sack = new Graphics();
    sack.circle(-19, 0, 15).fill(0xa86b3c).stroke(line);
    sack.roundRect(-25, -20, 12, 8, 3).fill(0xa86b3c).stroke(line);
    sack.circle(-19, 1, 6.5).fill(0xffc93e).stroke({ width: 2, color: INK });
    sack.visible = false;
    const g = new Graphics();
    for (const x of [-7, 7]) g.roundRect(x - 5, 8, 11, 12, 4).fill(0x3b4a6b).stroke(line);
    g.roundRect(-13, -10, 26, 24, 9).fill(0x8f78e6).stroke(line);
    // ears
    g.poly([-13, -28, -40, -40, -17, -15]).fill(0x6fcf7a).stroke(line);
    g.poly([13, -28, 40, -40, 17, -15]).fill(0x6fcf7a).stroke(line);
    g.poly([-17, -26, -31, -34, -18, -20]).fill(0xff9fb0);
    g.poly([17, -26, 31, -34, 18, -20]).fill(0xff9fb0);
    // head
    g.ellipse(0, -24, 20, 17).fill(0x6fcf7a).stroke(line);
    g.circle(-7, -27, 6).fill(SNOW).stroke({ width: 2, color: INK });
    g.circle(8, -27, 6).fill(SNOW).stroke({ width: 2, color: INK });
    g.circle(-5, -26, 2.6).fill(INK);
    g.circle(10, -26, 2.6).fill(INK);
    g.moveTo(-10, -16).quadraticCurveTo(1, -6, 13, -17).stroke(line);
    g.poly([3, -12, 8, -13, 6, -7]).fill(SNOW);
    // a hat it clearly stole
    g.poly([-15, -36, 0, -60, 15, -36]).fill(0xe25058).stroke(line);
    g.roundRect(-17, -40, 34, 8, 4).fill(SNOW).stroke(line);
    g.circle(0, -60, 5).fill(SNOW).stroke(line);
    sack.scale.set(1.35);
    g.scale.set(1.35);
    body.addChild(sack, g);
    root.addChild(shadow, body);
    return { root, body, sack };
}

/* ------------------------------------------------------------------ */
/* Snow cell                                                           */
/* ------------------------------------------------------------------ */

/** A fluffy snow-covered tile, drawn centred on (0, 0). */
export function makeSnowTile(cw: number, ch: number): Graphics {
    const g = new Graphics();
    g.roundRect(-cw / 2 - 1.5, -ch / 2, cw + 3, ch + 6, 9).fill({ color: 0x8fb3d9, alpha: 0.5 });
    g.roundRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 3, 9).fill(SNOW);
    g.roundRect(-cw / 2 + 3, ch / 2 - 6, cw - 6, 5, 2.5).fill({ color: 0xcfe3f5, alpha: 0.95 });
    g.circle(-cw / 2 + 10, -ch / 2 + 8, 2.6).fill({ color: 0xd2e7fa, alpha: 0.95 });
    g.circle(cw / 2 - 14, -ch / 2 + 14, 2).fill({ color: 0xd2e7fa, alpha: 0.85 });
    return g;
}
