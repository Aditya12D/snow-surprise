/**
 * What else the snow hides: a goblin that robs you (so you run after IT for
 * once), and buried gifts holding short power-ups. Golden mimics are ordinary
 * mimics with a flag, so they live in scene.ts.
 *
 * Power-ups exist only inside one run: reset() clears them and nothing here is
 * ever saved. Timers only advance through update(), so a pause freezes them.
 */
import { Container, Graphics } from 'pixi.js';
import { POWERS, type PowerId } from './content.ts';
import { iconSvg } from './icons.ts';
import { makeGoblin, type GoblinArt } from './art.ts';
import { sfx } from './audio.ts';
import { buzz } from './host.ts';
import { track } from './telemetry.ts';

/** What the scene lends to this module. */
export interface SurpriseCtx {
    layer: Container;
    player: { x: number; y: number };
    burst(x: number, y: number, n: number, color: number, speed: number, size: number, ttl: number): void;
    say(x: number, y: number, str: string, color: number, size: number, rank: number, ttl?: number): void;
    /** keep a body out of the houses */
    free(x: number, y: number, r: number): { x: number; y: number };
    /** coins collected so far this run */
    coins(): number;
    addCoins(n: number): void;
    /** counts as a bonk: combo, score, slow-mo */
    bonked(x: number, y: number): void;
    /** a house is on the loose: one chase at a time */
    houseAwake(): boolean;
    /** down a sinkhole: nothing to rob */
    away(): boolean;
    /** the goblin is dealt with, one way or another */
    settled(): void;
    powersChanged(left: Partial<Record<PowerId, number>>): void;
}

type GoblinState = 'waiting' | 'pop' | 'rush' | 'flee' | 'dig';

interface Goblin {
    art: GoblinArt;
    x: number;
    y: number;
    state: GoblinState;
    t: number;
    loot: number;
    hop: number;
    goal: { x: number; y: number };
    goalT: number;
}

interface Gift {
    root: Container;
    x: number;
    y: number;
    fromX: number;
    fromY: number;
    t: number;
    power: PowerId;
}

const GIFT_LIFE = 8;
const GIFT_TOSS = 0.45;
const RUSH_SPEED = 300;
/** Slower than the slowest boots: a straight chase always catches it. */
const FLEE_SPEED = 205;
const FLEE_TIME = 9;

/** Places a goblin runs to: along the road, and the gaps between driveways. */
const HIDEOUTS = [200, 420, 650, 900, 1180].flatMap((y) => [{ x: 360, y }]).concat(
    [395, 660, 930, 1190].flatMap((y) => [{ x: 205, y }, { x: 515, y }])
);

export type Surprises = ReturnType<typeof createSurprises>;

export function createSurprises(ctx: SurpriseCtx) {
    const { layer, player } = ctx;
    let goblin: Goblin | null = null;
    let gifts: Gift[] = [];
    const left = new Map<PowerId, number>();
    let shown = '';
    let clock = 0;

    function reset(): void {
        goblin = null;
        gifts = [];
        for (const k of layer.removeChildren()) k.destroy({ children: true });
        left.clear();
        publish();
    }

    /* ---------------- power-ups ---------------- */

    const active = (p: PowerId): boolean => (left.get(p) ?? 0) > 0;

    /** Tell the HUD, in tenths, so React isn't re-rendered every frame. */
    function publish(): void {
        const out: Partial<Record<PowerId, number>> = {};
        for (const [p, t] of left) out[p] = Math.ceil((t / POWERS[p].time) * 10) / 10;
        const key = JSON.stringify(out);
        if (key === shown) return;
        shown = key;
        ctx.powersChanged(out);
    }

    /** Same gift twice refills the timer (it never adds up); different ones run side by side. */
    function activate(p: PowerId): void {
        left.set(p, POWERS[p].time);
        publish();
        ctx.say(player.x, player.y - 66, POWERS[p].name, 0xffe08a, 36, 2, 1);
        sfx.newItem();
        buzz('success');
        track('power_up', { power: p });
    }

    /* ---------------- gifts ---------------- */

    function dropGift(x: number, y: number, power: PowerId): void {
        const root = new Container();
        const shine = new Graphics().circle(0, 0, 50).fill({ color: 0xffe08a, alpha: 0.3 }).circle(0, 0, 38).fill({ color: 0xfff3c4, alpha: 0.65 });
        const box = new Graphics().svg(iconSvg('gift'));
        box.pivot.set(24, 24);
        box.scale.set(1.5);
        root.addChild(shine, box);
        root.position.set(x, y);
        layer.addChild(root);
        // Thrown toward the road, where there is always room to grab it.
        const to = ctx.free(x + (x < 360 ? 62 : -62), Math.min(1210, y + 26), 20);
        gifts.push({ root, x: to.x, y: to.y, fromX: x, fromY: y, t: 0, power });
        sfx.popOut();
        ctx.burst(x, y, 10, 0xffe08a, 190, 5, 0.5);
    }

    function updateGifts(dt: number): void {
        for (let i = gifts.length - 1; i >= 0; i--) {
            const g = gifts[i];
            g.t += dt;
            const k = Math.min(1, g.t / GIFT_TOSS);
            const bob = k >= 1 ? Math.sin(g.t * 5) * 4 : Math.sin(Math.PI * k) * -60;
            g.root.position.set(g.fromX + (g.x - g.fromX) * k, g.fromY + (g.y - g.fromY) * k + bob);
            const rest = GIFT_LIFE - g.t;
            // Last seconds: shrink and blink, so losing it is never a mystery.
            g.root.scale.set(rest < 2.5 ? 0.6 + 0.16 * Math.max(0, rest) : 1);
            g.root.alpha = rest < 2.5 && Math.floor(g.t * 8) % 2 === 0 ? 0.45 : 1;
            const got = k >= 1 && Math.hypot(player.x - g.x, player.y - g.y) < 46;
            if (!got && rest > 0) continue;
            ctx.burst(g.x, g.y, got ? 16 : 6, got ? 0xffe08a : 0xffffff, got ? 230 : 120, 6, 0.55);
            g.root.destroy({ children: true });
            gifts.splice(i, 1);
            if (got) activate(g.power);
        }
    }

    /* ---------------- the goblin ---------------- */

    function hideGoblin(x: number, y: number): void {
        if (goblin) return;
        const art = makeGoblin();
        art.root.position.set(x, y);
        art.root.visible = false;
        layer.addChild(art.root);
        goblin = { art, x, y, state: 'waiting', t: 0, loot: 0, hop: 0, goal: { x, y }, goalT: 0 };
    }

    function pickHideout(g: Goblin): void {
        let best = -Infinity;
        for (const h of HIDEOUTS) {
            const away = Math.hypot(h.x - player.x, h.y - player.y);
            const walk = Math.hypot(h.x - g.x, h.y - g.y);
            if (walk < 60) continue;
            // Don't run straight past the shovel.
            const dot = ((h.x - g.x) * (player.x - g.x) + (h.y - g.y) * (player.y - g.y)) / (walk * (Math.hypot(player.x - g.x, player.y - g.y) || 1));
            const score = away - walk * 0.25 - Math.max(0, dot) * 260 + Math.random() * 160;
            if (score > best) {
                best = score;
                g.goal = h;
            }
        }
        g.goalT = 1.5;
    }

    function removeGoblin(): void {
        goblin?.art.root.destroy({ children: true });
        goblin = null;
    }

    function walk(g: Goblin, tx: number, ty: number, speed: number, dt: number): void {
        const dx = tx - g.x;
        const dy = ty - g.y;
        const d = Math.hypot(dx, dy) || 1;
        const a = ctx.free(g.x + (dx / d) * speed * dt, g.y + (dy / d) * speed * dt, 14);
        g.x = a.x;
        g.y = a.y;
        g.hop += dt * 11;
        g.art.body.y = -Math.abs(Math.sin(g.hop)) * 9;
        g.art.body.rotation = Math.sin(g.hop) * 0.12;
        if (Math.abs(dx) > 4) g.art.body.scale.x = dx < 0 ? -1 : 1;
    }

    function updateGoblin(dt: number): void {
        const g = goblin;
        if (!g) return;
        g.t += dt;
        if (g.state === 'waiting') {
            if (ctx.houseAwake()) return;
            g.state = 'pop';
            g.t = 0;
            g.art.root.visible = true;
            sfx.giggle();
            ctx.burst(g.x, g.y, 14, 0xffffff, 210, 6, 0.5);
        } else if (g.state === 'pop') {
            // Rises out of the snow and looks around: time to react.
            const k = Math.min(1, g.t / 0.35);
            g.art.root.scale.set(1, k);
            g.art.body.rotation = Math.sin(g.t * 22) * 0.1;
            if (g.t >= 0.85) {
                g.state = 'rush';
                g.t = 0;
                g.art.root.scale.set(1);
            }
        } else if (g.state === 'rush') {
            walk(g, player.x, player.y, RUSH_SPEED, dt);
            const close = Math.hypot(player.x - g.x, player.y - g.y) < 38;
            if (ctx.away()) {
                g.art.root.position.set(g.x, g.y);
                return;
            }
            if (close && active('shield')) {
                ctx.burst(player.x, player.y, 12, 0x9fe7ff, 240, 6, 0.45);
                dig(g);
            } else if (close) {
                g.loot = Math.min(ctx.coins(), Math.max(80, Math.min(500, Math.round(ctx.coins() * 0.15))));
                ctx.addCoins(-g.loot);
                g.art.sack.visible = true;
                g.state = 'flee';
                g.t = 0;
                pickHideout(g);
                ctx.say(player.x, player.y - 62, 'Thief!', 0xff8a5c, 42, 3);
                ctx.burst(player.x, player.y, 14, 0xffc93e, 240, 6, 0.6);
                sfx.giggle();
                buzz('error');
            } else if (g.t > 4) dig(g);
        } else if (g.state === 'flee') {
            g.goalT -= dt;
            if (g.goalT <= 0 || Math.hypot(g.goal.x - g.x, g.goal.y - g.y) < 20) pickHideout(g);
            walk(g, g.goal.x, g.goal.y, FLEE_SPEED, dt);
            if (Math.random() < dt * 5) ctx.burst(g.x, g.y, 1, 0xffc93e, 60, 5, 0.6);
            if (g.t > FLEE_TIME) dig(g);
        } else {
            g.art.root.scale.set(1, Math.max(0.02, 1 - g.t / 0.5));
            g.art.body.rotation = Math.sin(g.t * 40) * 0.2;
            if (Math.random() < dt * 30) ctx.burst(g.x, g.y + 10, 1, 0xffffff, 150, 6, 0.4);
            if (g.t >= 0.5) {
                track('goblin', { caught: 0, loot: g.loot });
                removeGoblin();
                ctx.settled();
                return;
            }
        }
        g.art.root.position.set(g.x, g.y);
    }

    function dig(g: Goblin): void {
        g.state = 'dig';
        g.t = 0;
        sfx.sinkhole();
    }

    /** Shovel swing at (x, y): bonks the goblin when it is in reach. */
    function swing(x: number, y: number, reach: number): void {
        const g = goblin;
        if (!g || g.state === 'waiting' || g.state === 'dig' || (g.state === 'pop' && g.t < 0.35)) return;
        if (Math.hypot(g.x - x, g.y - y) > reach + 20) return;
        // Everything it took, and as much again.
        ctx.addCoins(g.loot > 0 ? g.loot * 2 : 120);
        ctx.bonked(g.x, g.y);
        ctx.burst(g.x, g.y, 24, 0xffc93e, 270, 7, 0.8);
        sfx.pickup();
        track('goblin', { caught: 1, loot: g.loot });
        removeGoblin();
        ctx.settled();
    }

    /** A house woke up: the goblin drops everything and leaves. */
    function scare(): void {
        const g = goblin;
        if (!g || g.state === 'waiting' || g.state === 'dig') return;
        if (g.loot > 0) {
            ctx.addCoins(g.loot);
            ctx.burst(g.x, g.y, 12, 0xffc93e, 200, 6, 0.6);
            g.loot = 0;
        }
        g.art.sack.visible = false;
        dig(g);
    }

    /* ---------------- frame ---------------- */

    function update(dt: number): void {
        clock += dt;
        for (const [p, t] of left) {
            if (t - dt <= 0) left.delete(p);
            else left.set(p, t - dt);
        }
        publish();
        if (active('double') && Math.floor(clock * 6) !== Math.floor((clock - dt) * 6)) {
            ctx.burst(player.x, player.y - 10, 1, 0xffc93e, 110, 5, 0.6);
        }
        updateGifts(dt);
        updateGoblin(dt);
    }

    return {
        reset,
        update,
        active,
        activate,
        dropGift,
        hideGoblin,
        scare,
        swing,
        busy: () => goblin !== null,
        snap: () => ({
            goblin: goblin && { x: goblin.x, y: goblin.y, state: goblin.state, loot: goblin.loot },
            gifts: gifts.map((g) => ({ x: g.x, y: g.y, t: g.t, power: g.power })),
            powers: Object.fromEntries(left),
        }),
    };
}
