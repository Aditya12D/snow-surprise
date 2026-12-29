/**
 * Procedural art for "Shovel or Run!" — every sprite is drawn with Pixi
 * Graphics so the game ships with zero image assets. All geometry is in
 * design units (see stage.ts); anchors are centred unless noted.
 */
import { Container, Graphics, Text } from 'pixi.js';

export const GAME_FONT = '"Fredoka Variable", "Fredoka", "Nunito Variable", ui-rounded, system-ui, sans-serif';
export const EMOJI_FONT =
    '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Fredoka Variable", sans-serif';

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

export const ROOFS: { roof: number; dark: number; door: number }[] = [
    { roof: 0xe86f60, dark: 0xc24e45, door: 0x9b3b35 },
    { roof: 0x6c9bd6, dark: 0x4573b4, door: 0x2f4f80 },
    { roof: 0xf0b24a, dark: 0xce8a28, door: 0x9a6518 },
    { roof: 0x63b49a, dark: 0x3d8a73, door: 0x2f6b59 },
    { roof: 0xa987d8, dark: 0x7f5fb8, door: 0x5e4390 },
];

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

/** A cosy top-down-ish house. Bounding box ≈ 144 × 126 (roof smoke goes higher). */
export function makeHouse(set: { roof: number; dark: number; door: number }): Container {
    const c = new Container();
    const g = new Graphics();

    // ground shadow
    g.roundRect(6, 20, 132, 106, 14).fill({ color: 0x1e325a, alpha: 0.14 });
    // walls
    g.roundRect(4, 12, 136, 110, 12).fill(0xf1e1c6);
    g.roundRect(4, 94, 136, 28, 12).fill({ color: 0xd6c1a1, alpha: 0.5 });

    // roof
    g.roundRect(12, 2, 120, 88, 10).fill(set.dark);
    g.roundRect(12, 2, 120, 78, 10).fill(set.roof);
    for (let i = 0; i < 3; i++) {
        g.roundRect(24, 38 + i * 13, 96, 3, 1.5).fill({ color: 0x000000, alpha: 0.08 });
    }

    // chimney + static smoke puffs
    g.circle(113, -52, 9).fill({ color: SNOW, alpha: 0.55 });
    g.circle(106, -38, 7).fill({ color: SNOW, alpha: 0.8 });
    g.roundRect(94, -22, 20, 28, 4).fill(0x8a4b3a);
    g.roundRect(92, -28, 24, 10, 4).fill(SNOW);
    g.roundRect(92, -21, 24, 3, 1.5).fill(SNOW_SHADE);

    // snow cap on the roof ridge
    g.roundRect(8, 0, 128, 20, 10).fill(SNOW_SHADE);
    g.roundRect(8, -9, 128, 21, 10).fill(SNOW);
    g.roundRect(26, -5, 40, 5, 2.5).fill({ color: SNOW_SHADE, alpha: 0.75 });

    // windows
    for (const wx of [18, 98]) {
        g.roundRect(wx, 92, 28, 25, 5).fill(0x2a3a5c);
        g.roundRect(wx + 2, 94, 24, 21, 4).fill(0xffe6a0);
        g.roundRect(wx + 12.5, 94, 3, 21, 1).fill({ color: 0x2a3a5c, alpha: 0.85 });
        g.roundRect(wx + 2, 102.5, 24, 3, 1).fill({ color: 0x2a3a5c, alpha: 0.85 });
    }

    // door
    g.roundRect(55, 91, 34, 32, 6).fill(set.dark);
    g.roundRect(59, 95, 26, 25, 4).fill(set.door);
    g.circle(80, 108, 2.8).fill(0xffe6a0);

    // little snow drifts against the walls
    g.ellipse(22, 121, 26, 7).fill({ color: SNOW, alpha: 0.8 });
    g.ellipse(122, 122, 25, 7).fill({ color: SNOW, alpha: 0.75 });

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
export function makeHouseMimic(set: { roof: number; dark: number; door: number }): HouseMimicArt {
    const root = new Container();
    const shadow = new Graphics().ellipse(0, 66, 78, 20).fill({ color: INK, alpha: 0.22 });
    const feet = new Graphics();
    for (const fx of [-36, 36]) {
        feet.roundRect(fx - 9, 48, 18, 24, 6).fill(set.dark);
        feet.roundRect(fx - 20, 64, 40, 17, 8).fill(INK);
        feet.roundRect(fx - 20, 62, 40, 7, 3.5).fill(SNOW);
    }
    const body = new Container();
    const house = makeHouse(set);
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
    bubble: Container;
}

export function makeMimic(): MimicArt {
    const root = new Container();
    const body = new Graphics();
    body.ellipse(2, 15, 40, 13).fill({ color: INK, alpha: 0.16 });
    body.ellipse(0, 6, 37, 28).fill(SNOW_SHADE);
    body.ellipse(0, 0, 36, 27).fill(SNOW);
    body.ellipse(-11, -11, 15, 8).fill({ color: SNOW, alpha: 0.9 });
    body.circle(18, 12, 2.4).fill({ color: 0xbcd6ee, alpha: 0.9 });
    body.circle(-21, 13, 2).fill({ color: 0xbcd6ee, alpha: 0.9 });
    root.addChild(body);

    const face = new Graphics();
    root.addChild(face);

    // speech bubble: "just snow here!"
    const bubble = new Container();
    const bg = new Graphics();
    bg.roundRect(-63, -30, 126, 30, 15).fill({ color: 0xffffff, alpha: 0.96 });
    bg.roundRect(-63, -30, 126, 30, 15).stroke({ width: 2.5, color: INK, alpha: 0.85 });
    bg.poly([-8, -1, 8, -1, 0, 10]).fill(0xffffff);
    bubble.addChild(bg);
    const label = new Text({
        text: 'just snow here!',
        style: { fontFamily: GAME_FONT, fontSize: 16, fontWeight: '700', fill: INK },
    });
    label.anchor.set(0.5);
    label.y = -15;
    bubble.addChild(label);
    bubble.position.set(0, -60);
    bubble.visible = false;
    root.addChild(bubble);

    return { root, body, face, bubble };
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
