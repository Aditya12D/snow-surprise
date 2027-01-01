/**
 * House art: 3 areas x 4 levels, drawn as SVG strings so the town screen
 * (React) and the street (Pixi, via Graphics.svg) show the very same house.
 *
 * Plot box: x 0..144, ground at y = 122. Tall houses grow upward to y = -58.
 * Pixi's SVG reader wants plain shapes: fill/stroke/opacity attributes on each
 * one, paths instead of polygons, and no transforms.
 */

interface Paint {
    roof: string;
    dark: string;
    door: string;
}

export const PAINT: Paint[] = [
    { roof: '#e86f60', dark: '#c24e45', door: '#9b3b35' },
    { roof: '#6c9bd6', dark: '#4573b4', door: '#2f4f80' },
    { roof: '#f0b24a', dark: '#ce8a28', door: '#9a6518' },
    { roof: '#63b49a', dark: '#3d8a73', door: '#2f6b59' },
    { roof: '#a987d8', dark: '#7f5fb8', door: '#5e4390' },
];

const SNOW = '#ffffff';
const SHADE = '#cfe2f4';
const LIT = '#ffe6a0';
const FRAME = '#2a3a5c';
const GOLD = '#ffd76a';
const LEAF = '#3a8f68';

const o = (a: number) => (a < 1 ? ` opacity="${a}"` : '');
const R = (x: number, y: number, w: number, h: number, fill: string, r = 0, a = 1) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${fill}"${o(a)}/>`;
const E = (x: number, y: number, rx: number, ry: number, fill: string, a = 1) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${o(a)}/>`;
const P = (d: string, fill: string, a = 1) => `<path d="${d}" fill="${fill}"${o(a)}/>`;
const L = (d: string, stroke: string, w: number, a = 1) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o(a)}/>`;

/* ---------------- shared pieces ---------------- */

const ground = () => E(72, 121, 74, 11, '#1e325a', 0.16);
const drifts = () => E(20, 122, 24, 7, SNOW, 0.9) + E(126, 122, 22, 7, SNOW, 0.9);

function win(x: number, y: number, w: number, h: number, frame = FRAME): string {
    return (
        R(x - 2.5, y - 2.5, w + 5, h + 5, frame, 4) +
        R(x, y, w, h, LIT, 2) +
        R(x, y + h * 0.55, w, h * 0.45, '#ffc96b', 2, 0.55) +
        R(x + w / 2 - 1, y, 2, h, frame) +
        R(x, y + h / 2 - 1, w, 2, frame) +
        R(x - 4, y + h + 2, w + 8, 4, SNOW, 2)
    );
}

function arched(x: number, y: number, w: number, h: number, frame = FRAME, glass = LIT): string {
    const r = w / 2;
    const shape = (g: number) =>
        `M${x - g} ${y + h + g}L${x - g} ${y + r}Q${x - g} ${y - g} ${x + r} ${y - g}Q${x + w + g} ${y - g} ${x + w + g} ${y + r}L${x + w + g} ${y + h + g}Z`;
    return P(shape(2.5), frame) + P(shape(0), glass) + R(x + r - 1, y + 1, 2, h, frame) + R(x, y + h * 0.5, w, 2, frame);
}

function door(x: number, y: number, w: number, h: number, c: Paint, fancy = false): string {
    const body = fancy ? arched(x, y, w, h, c.dark, c.door) : R(x - 3, y - 3, w + 6, h + 3, c.dark, 4) + R(x, y, w, h, c.door, 3);
    return body + `<circle cx="${x + w - 5}" cy="${y + h * 0.58}" r="2.4" fill="${LIT}"/>`;
}

function chimney(x: number, y: number, h: number, fill = '#8a4b3a'): string {
    return R(x, y, 18, h, fill, 2) + R(x, y + 11, 18, 2, '#5f3128', 0, 0.5) + R(x - 3, y - 6, 24, 10, SNOW, 5) + R(x - 2, y + 1, 22, 3, SHADE, 1);
}

/** Trapezoid roof with tile lines and a thick snow cap. */
function roof(x1: number, y1: number, x2: number, y2: number, inset: number, c: Paint): string {
    const h = y2 - y1;
    const at = (k: number) => [x1 + inset * (1 - k), x2 - inset * (1 - k)];
    let s = P(`M${x1} ${y2}L${x1 + inset} ${y1}L${x2 - inset} ${y1}L${x2} ${y2}Z`, c.roof);
    for (const k of [0.45, 0.72]) {
        const [a, b] = at(k);
        s += R(a + 5, y1 + h * k, b - a - 10, 3, c.dark, 1, 0.55);
    }
    const [a, b] = at(0.3);
    s += R(x1, y2 - 6, x2 - x1, 8, c.dark, 4);
    s += P(`M${x1 + inset - 5} ${y1 + 1}Q${x1 + inset} ${y1 - 9} ${x1 + inset + 12} ${y1 - 9}L${x2 - inset - 12} ${y1 - 9}Q${x2 - inset} ${y1 - 9} ${x2 - inset + 5} ${y1 + 1}L${b} ${y1 + h * 0.3}Q${b - 12} ${y1 + h * 0.5} ${b - 24} ${y1 + h * 0.26}Q${(a + b) / 2 + 10} ${y1 + h * 0.5} ${(a + b) / 2 - 6} ${y1 + h * 0.24}Q${a + 16} ${y1 + h * 0.52} ${a} ${y1 + h * 0.3}Z`, SNOW);
    return s;
}

/** Front-facing gable: coloured bargeboards with snow on top. */
function gable(cx: number, top: number, half: number, base: number, wall: string, c: Paint): string {
    return (
        P(`M${cx - half + 8} ${base}L${cx} ${top + 10}L${cx + half - 8} ${base}Z`, wall) +
        L(`M${cx - half + 4} ${base}L${cx} ${top + 6}L${cx + half - 4} ${base}`, c.roof, 11) +
        L(`M${cx - half + 2} ${base - 5}L${cx} ${top - 1}L${cx + half - 2} ${base - 5}`, SNOW, 7)
    );
}

function lights(x1: number, x2: number, y: number, sag: number): string {
    const n = Math.max(3, Math.round((x2 - x1) / 13));
    const mid = (x1 + x2) / 2;
    let s = L(`M${x1} ${y}Q${mid} ${y + sag * 2} ${x2} ${y}`, FRAME, 1.5, 0.7);
    const cols = ['#ff6b6b', '#ffe08a', '#7df2c0', '#9fe7ff'];
    for (let i = 0; i <= n; i++) {
        const k = i / n;
        s += `<circle cx="${(x1 + (x2 - x1) * k).toFixed(1)}" cy="${(y + 2 + sag * 4 * k * (1 - k)).toFixed(1)}" r="3.2" fill="${cols[i % 4]}"/>`;
    }
    return s;
}

const wreath = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${LEAF}" stroke-width="${r * 0.75}"/>` + `<circle cx="${x}" cy="${y + r}" r="${r * 0.42}" fill="#ff5c6c"/>`;
const bush = (x: number) => E(x, 117, 11, 9, LEAF) + E(x, 111, 9, 4, SNOW);
const topiary = (x: number) => R(x - 5, 112, 10, 10, '#a8603c', 2) + P(`M${x - 9} 113L${x} 84L${x + 9} 113Z`, LEAF) + P(`M${x - 4} 97L${x} 84L${x + 4} 97Z`, SNOW);
const lantern = (x: number, y: number) => R(x - 4, y, 8, 11, FRAME, 2) + R(x - 2, y + 2, 4, 7, GOLD, 1) + `<circle cx="${x}" cy="${y + 5}" r="10" fill="${GOLD}" opacity="0.22"/>`;
const flag = (x: number, y: number, c: Paint) => L(`M${x} ${y}L${x} ${y - 17}`, FRAME, 2.5) + P(`M${x} ${y - 18}L${x + 16} ${y - 13}L${x} ${y - 8}Z`, c.roof);

function planks(x: number, y: number, w: number, h: number, step: number, fill: string, line: string): string {
    let s = R(x, y, w, h, fill, 3);
    for (let yy = y + step; yy < y + h - 2; yy += step) s += R(x + 1, yy, w - 2, 2, line, 0, 0.5);
    return s;
}

/* ---------------- Snowy Village ---------------- */

const VILLAGE: ((c: Paint) => string)[] = [
    // a patched-up shack
    (c) =>
        R(95, 14, 9, 30, '#7c8799', 1) + R(91, 10, 17, 6, SNOW, 3) +
        planks(24, 52, 96, 70, 14, '#b98e66', '#8d6644') +
        P('M14 58L32 26L112 22L130 58Z', c.dark) + R(66, 38, 22, 13, '#b98e66', 1) +
        P('M26 32Q30 15 46 16L104 12Q118 14 122 34Q112 44 100 33Q86 42 70 31Q50 44 26 32Z', SNOW) +
        R(13, 54, 118, 7, '#8d6644', 3) +
        R(33, 74, 22, 20, FRAME, 2) + L('M31 78L57 90M31 91L57 77', '#d9b48c', 5) +
        R(72, 78, 27, 44, '#8d6644', 2) + R(76, 82, 19, 40, '#6f4d31', 1) + `<circle cx="91" cy="103" r="2" fill="${LIT}"/>` +
        L('M12 122L12 104M12 108L24 108', '#8d6644', 4),
    // a tidy cottage
    (c) =>
        chimney(98, -14, 34) +
        R(12, 50, 120, 72, '#f6e8cf', 5) + R(12, 108, 120, 14, '#c9b190', 4) +
        roof(2, 6, 142, 56, 24, c) +
        win(24, 72, 24, 24) + win(97, 72, 24, 24) +
        door(59, 78, 27, 44, c),
    // two floors, dormer, shutters
    (c) =>
        chimney(106, -44, 40) +
        R(10, 14, 124, 108, '#fbeed6', 5) + R(10, 110, 124, 12, '#b9a07e', 4) + R(10, 64, 124, 5, c.dark, 2, 0.8) +
        roof(0, -28, 144, 20, 26, c) +
        gable(72, -38, 27, 2, '#fbeed6', c) + `<circle cx="72" cy="-11" r="7.500" fill="${FRAME}"/><circle cx="72" cy="-11" r="5" fill="${LIT}"/>` +
        [24, 61, 98].map((x) => R(x - 7, 31, 36, 24, c.roof, 2) + win(x, 31, 22, 22)).join('') +
        win(20, 80, 26, 20) + win(98, 80, 26, 20) +
        door(59, 82, 26, 40, c, true) + P('M50 82L56 70L88 70L94 82Z', c.roof) + R(54, 66, 36, 6, SNOW, 3) + wreath(72, 96, 6) +
        bush(33) + bush(111),
    // the manor: tower, balcony, lights
    (c) =>
        chimney(22, -44, 34) +
        R(6, 10, 112, 112, '#fff4df', 4) + R(6, 110, 130, 12, '#b9a07e', 4) + R(6, 62, 96, 5, GOLD, 2) +
        roof(-2, -32, 112, 16, 24, c) +
        gable(44, -42, 25, -3, '#fff4df', c) + `<circle cx="44" cy="-15" r="7" fill="${FRAME}"/><circle cx="44" cy="-15" r="4.500" fill="${LIT}"/>` +
        // tower
        R(96, -12, 44, 134, '#f4e2c2', 4) + R(96, 104, 44, 18, '#b9a07e', 4) + R(94, 44, 48, 5, GOLD, 2) +
        P('M88 -8L118 -54L148 -8Z', c.roof) + P('M118 -54L133 -31Q127 -22 120 -30Q112 -20 103 -31Z', SNOW) + R(88, -11, 60, 6, c.dark, 3) + flag(118, -52, c) +
        arched(107, 6, 22, 30) + arched(107, 62, 22, 32) +
        // balcony
        arched(17, 26, 20, 30) + arched(64, 26, 20, 30) + R(8, 52, 86, 4, SNOW, 2) +
        [12, 24, 36, 48, 60, 72, 84].map((x) => R(x, 56, 3, 9, '#ffffff')).join('') +
        win(15, 82, 22, 18) + door(51, 80, 28, 42, c, true) + wreath(65, 95, 6.5) +
        lights(4, 94, 18, 4) + lantern(44, 84) + lantern(86, 84) + topiary(12) + topiary(90),
];

/* ---------------- Frostwood ---------------- */

const LOG = '#a8703f';
const LOG_D = '#7a4b2e';

const stones = (x: number, y: number, w: number, h: number) => {
    let s = R(x, y, w, h, '#8e99ad', 4);
    for (let i = 0; i * 19 < w - 14; i++) s += R(x + 4 + i * 19, y + 5 + (i % 2) * 8, 14, 8, i % 3 ? '#a9b4c6' : '#78849a', 3);
    return s;
};

const FROSTWOOD: ((c: Paint) => string)[] = [
    // trapper's log cabin
    () =>
        chimney(28, 8, 34, '#78849a') +
        planks(14, 58, 116, 64, 11, LOG, LOG_D) + [64, 75, 86, 97, 108].map((y) => `<circle cx="14" cy="${y}" r="5" fill="#c99462"/><circle cx="130" cy="${y}" r="5" fill="#c99462"/>`).join('') +
        P('M2 64L26 28L118 28L142 64Z', LOG_D) + P('M10 50Q18 18 34 19L110 19Q128 18 134 50Q120 60 106 48Q88 60 72 47Q52 60 36 48Q22 60 10 50Z', SNOW) +
        win(30, 76, 18, 18, LOG_D) + R(74, 76, 30, 46, LOG_D, 3) + R(78, 80, 22, 42, '#5b3721', 2) + `<circle cx="95" cy="102" r="2.2" fill="${LIT}"/>`,
    // chalet
    (c) =>
        chimney(104, -14, 50, '#78849a') +
        planks(18, 44, 108, 46, 11, LOG, LOG_D) + stones(14, 88, 116, 34) +
        gable(72, -10, 72, 56, LOG, c) + `<circle cx="72" cy="28" r="12" fill="${LOG_D}"/><circle cx="72" cy="28" r="9" fill="${LIT}"/>` + R(71, 19, 2, 18, LOG_D) + R(63, 27, 18, 2, LOG_D) +
        win(28, 62, 20, 17, LOG_D) + win(96, 62, 20, 17, LOG_D) + door(59, 78, 27, 44, c),
    // tall chalet with a balcony
    (c) =>
        chimney(110, -40, 60, '#78849a') +
        planks(14, 16, 116, 72, 11, '#b67b47', LOG_D) + stones(10, 86, 124, 36) +
        gable(72, -44, 74, 26, '#b67b47', c) + arched(60, -14, 24, 28, LOG_D) +
        arched(24, 34, 19, 26, LOG_D) + arched(62, 34, 20, 26, LOG_D) + arched(101, 34, 19, 26, LOG_D) +
        R(8, 60, 128, 5, SNOW, 2) + R(10, 76, 124, 5, LOG_D, 1) + [14, 27, 40, 53, 66, 79, 92, 105, 118, 129].map((x) => R(x, 64, 5, 14, c.roof, 1)).join('') +
        win(22, 94, 20, 15, LOG_D) + win(102, 94, 20, 15, LOG_D) + door(59, 88, 27, 34, c, true) + lantern(50, 90) + lantern(95, 90),
    // the great lodge
    (c) =>
        chimney(62, -50, 50, '#78849a') +
        planks(4, 6, 136, 84, 11, '#c2854e', LOG_D) + stones(2, 88, 140, 34) +
        P('M34 -28L110 -28L122 14L22 14Z', c.dark) + R(36, -36, 72, 14, SNOW, 7) +
        gable(30, -36, 38, 22, '#c2854e', c) + gable(114, -36, 38, 22, '#c2854e', c) +
        arched(22, -6, 16, 22, LOG_D) + arched(106, -6, 16, 22, LOG_D) +
        // great window
        P('M44 82L44 30L72 2L100 30L100 82Z', LOG_D) + P('M49 79L49 33L72 10L95 33L95 79Z', LIT) + P('M49 79L49 56L95 56L95 79Z', '#ffc96b', 0.55) +
        R(70, 10, 4, 70, LOG_D) + R(49, 34, 46, 3, LOG_D) + R(49, 57, 46, 3, LOG_D) + L('M40 32L72 0L104 32', c.roof, 7) + L('M39 28L72 -5L105 28', SNOW, 5) +
        win(13, 36, 19, 24, LOG_D) + win(112, 36, 19, 24, LOG_D) +
        R(0, 76, 144, 5, SNOW, 2) + [3, 16, 29, 110, 123, 136].map((x) => R(x, 80, 5, 10, c.roof, 1)).join('') +
        door(57, 88, 30, 34, c, true) + wreath(72, 101, 6) + lights(2, 44, 24, 4) + lights(100, 142, 24, 4) +
        win(14, 96, 20, 14, LOG_D) + win(110, 96, 20, 14, LOG_D) + lantern(46, 92) + lantern(98, 92) + topiary(40) + topiary(104),
];

/* ---------------- Crystal Heights ---------------- */

const ICE = '#d5ecfb';
const ICE_D = '#9cc4e6';
const ICE_L = '#f2fbff';

const shard = (x: number, y: number, w: number, h: number, fill = '#9fe7ff') =>
    P(`M${x - w} ${y}L${x - w * 0.7} ${y - h * 0.7}L${x} ${y - h}L${x + w * 0.7} ${y - h * 0.62}L${x + w} ${y}Z`, fill) +
    P(`M${x} ${y}L${x} ${y - h}L${x + w * 0.7} ${y - h * 0.62}L${x + w} ${y}Z`, '#4f9ed6', 0.4);
const spire = (x: number, w: number, top: number, base: number, c: Paint) =>
    P(`M${x - w} ${base}L${x} ${top}L${x + w} ${base}Z`, c.roof) + P(`M${x} ${top}L${x + w} ${base}L${x} ${base}Z`, c.dark, 0.55) +
    P(`M${x} ${top - 2}L${x + w * 0.45} ${top + (base - top) * 0.42}Q${x} ${top + (base - top) * 0.62} ${x - w * 0.45} ${top + (base - top) * 0.42}Z`, SNOW);
function icicles(x1: number, x2: number, y: number): string {
    let s = '';
    for (let x = x1, i = 0; x + 8 <= x2; x += 10, i++) s += P(`M${x} ${y}L${x + 8} ${y}L${x + 4} ${y + 8 + (i % 3) * 4}Z`, ICE_L);
    return s;
}
const iceWall = (x: number, y: number, w: number, h: number) => {
    let s = R(x, y, w, h, ICE, 3) + R(x + w * 0.66, y, w * 0.34, h, ICE_D, 3, 0.5);
    for (let yy = y + 16; yy < y + h - 4; yy += 18) s += R(x + 2, yy, w - 4, 2, ICE_D, 0, 0.7);
    return s;
};

const CRYSTAL: ((c: Paint) => string)[] = [
    // igloo
    (c) =>
        P('M12 122L12 100Q12 42 72 42Q132 42 132 100L132 122Z', ICE) + P('M90 45Q132 54 132 100L132 122L106 122L106 92Q106 62 90 45Z', ICE_D, 0.5) +
        L('M16 88Q72 76 128 88M26 66Q72 54 118 66M72 42L72 58M48 62L46 80M97 62L99 80M30 88L29 104M115 88L116 104', ICE_D, 2.5) +
        P('M28 62Q44 38 72 38Q102 38 116 62Q98 58 88 64Q74 52 60 62Q46 54 28 62Z', SNOW) +
        P('M44 122L44 104Q44 78 72 78Q100 78 100 104L100 122Z', ICE_L) + P('M53 122L53 105Q53 88 72 88Q91 88 91 105L91 122Z', FRAME) + P('M60 122L60 108Q60 96 72 96Q84 96 84 108L84 122Z', c.door),
    // ice cottage
    (c) =>
        shard(18, 122, 13, 52) +
        iceWall(20, 48, 106, 74) + P('M8 56L72 -14L136 56Z', c.roof) + P('M72 -14L136 56L72 56Z', c.dark, 0.45) +
        P('M72 -22L104 18Q94 30 84 18Q74 32 62 18Q50 30 40 18Z', SNOW) + icicles(12, 134, 55) +
        arched(28, 74, 20, 28) + arched(97, 74, 20, 28) + door(59, 78, 27, 44, c, true) + `<circle cx="72" cy="38" r="8" fill="${ICE_L}"/><circle cx="72" cy="38" r="5" fill="${LIT}"/>`,
    // twin-spired hall
    (c) =>
        iceWall(26, 20, 92, 102) + P('M20 26L72 -24L124 26Z', c.roof) + P('M72 -24L124 26L72 26Z', c.dark, 0.45) + P('M72 -30L95 -6Q84 6 74 -6Q62 6 49 -6Z', SNOW) +
        iceWall(6, 8, 34, 114) + iceWall(104, 8, 34, 114) + spire(23, 24, -50, 12, c) + spire(121, 24, -50, 12, c) +
        icicles(40, 104, 26) + icicles(2, 46, 12) + icicles(100, 144, 12) +
        arched(15, 30, 16, 26) + arched(113, 30, 16, 26) + arched(15, 76, 16, 26) + arched(113, 76, 16, 26) +
        arched(50, 42, 16, 24) + arched(78, 42, 16, 24) + door(58, 80, 28, 42, c, true) + `<circle cx="72" cy="10" r="8" fill="${ICE_L}"/><circle cx="72" cy="10" r="5" fill="${LIT}"/>` +
        shard(46, 122, 7, 24),
    // the crystal palace
    (c) =>
        shard(6, 122, 10, 46) + shard(139, 122, 10, 46) +
        iceWall(44, -8, 56, 130) + spire(72, 34, -60, -2, c) +
        iceWall(14, 26, 34, 96) + iceWall(96, 26, 34, 96) + spire(31, 23, -28, 30, c) + spire(113, 23, -28, 30, c) +
        R(12, 30, 38, 5, GOLD, 2) + R(94, 30, 38, 5, GOLD, 2) + R(40, -3, 64, 5, GOLD, 2) +
        icicles(44, 100, 2) + icicles(12, 48, 35) + icicles(96, 132, 35) +
        // rose window
        `<circle cx="72" cy="36" r="17" fill="${GOLD}"/><circle cx="72" cy="36" r="13" fill="#ff9fc8"/>` + P('M72 23L76 32L85 36L76 40L72 49L68 40L59 36L68 32Z', LIT) +
        arched(23, 48, 16, 26) + arched(105, 48, 16, 26) + arched(23, 88, 16, 20) + arched(105, 88, 16, 20) +
        R(50, 62, 44, 4, GOLD, 2) + door(57, 78, 30, 44, c, true) + lights(46, 98, 66, 3) +
        P('M72 -74L75 -65L84 -64L77 -58L79 -49L72 -54L65 -49L67 -58L60 -64L69 -65Z', GOLD) +
        shard(46, 122, 8, 30, '#ffb3dc') + shard(98, 122, 8, 30, '#ffb3dc') + lantern(50, 84) + lantern(94, 84),
];

const ART = [VILLAGE, FROSTWOOD, CRYSTAL];

/** Inner shapes only (for nesting in a bigger SVG). */
export function houseShapes(area: number, level: number, paint: number): string {
    return ground() + ART[area][level](PAINT[paint] ?? PAINT[0]) + drifts();
}

export function houseSvg(area: number, level: number, paint: number): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -76 144 206">${houseShapes(area, level, paint)}</svg>`;
}

/** Where smoke leaves the chimney, or null when there is none. */
export const SMOKE: ([number, number] | null)[][] = [
    [[99, 8], [107, -24], [115, -54], [31, -54]],
    [[37, -2], [113, -24], [119, -50], [71, -60]],
    [null, null, null, null],
];
