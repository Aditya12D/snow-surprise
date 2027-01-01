/**
 * Every icon in the game, drawn by hand on a 48x48 grid: chunky navy outline,
 * flat colour, one highlight. Used inline by React and via Graphics.svg() in
 * Pixi, so keep to basic shapes with attributes (no CSS, no gradients).
 */
const I = '#17223b';

export const ICONS = {
    /* ---- weird things ---- */
    duck: `<path d="M7 29C7 39 15 43 25 43C35 43 42 37 42 28C42 24 38 23 35 26C32 28 28 27 27 24L12 24C9 24 7 26 7 29Z" fill="#ffd23e"/><circle cx="19" cy="16" r="10.5" fill="#ffd23e"/><path d="M9 16L2 18L9 22Z" fill="#ff8a3c"/><path d="M20 32C23 37 30 37 33 32" fill="none"/><circle cx="16" cy="14" r="1.6" fill="${I}"/>`,
    sock: `<path d="M17 5L34 5L34 26C34 31 24 43 15 43C8 43 5 37 9 33C13 30 17 28 17 23Z" fill="#6c9bd6"/><path d="M17 5L34 5L34 12L17 12Z" fill="#ffffff"/><path d="M17 19L34 19" fill="none" stroke="#ffffff" stroke-width="4"/><path d="M8 35C12 35 15 38 15 43C8 43 5 39 8 35Z" fill="#ff6b6b"/>`,
    tuba: `<path d="M6 6L26 6L20 16L20 32C20 39 36 39 36 32L36 18" fill="none" stroke="${I}" stroke-width="12"/><path d="M20 15L20 32C20 39 36 39 36 32L36 18" fill="none" stroke="#f0b24a" stroke-width="6"/><path d="M5 5L31 5L24 17L16 17Z" fill="#ffd76a"/><path d="M31 18L42 18" fill="none" stroke-width="5"/><circle cx="28" cy="26" r="3" fill="#ffffff"/>`,
    clock: `<path d="M13 40L9 45M35 40L39 45" fill="none" stroke-width="5"/><circle cx="11" cy="11" r="6" fill="#ffb23e"/><circle cx="37" cy="11" r="6" fill="#ffb23e"/><circle cx="24" cy="26" r="17" fill="#ff6b6b"/><circle cx="24" cy="26" r="11" fill="#ffffff"/><path d="M24 19L24 26L29 29" fill="none"/>`,
    frog: `<ellipse cx="24" cy="30" rx="19" ry="14" fill="#63b46a"/><circle cx="13" cy="14" r="8" fill="#63b46a"/><circle cx="35" cy="14" r="8" fill="#63b46a"/><circle cx="13" cy="14" r="4" fill="#ffffff"/><circle cx="35" cy="14" r="4" fill="#ffffff"/><circle cx="14" cy="14" r="1.2" fill="${I}"/><circle cx="34" cy="14" r="1.2" fill="${I}"/><path d="M12 30C18 37 30 37 36 30" fill="none"/>`,
    ice: `<path d="M8 15L26 6L42 14L40 36L23 44L7 35Z" fill="#a9dcf7"/><path d="M8 15L24 23L42 14L26 6Z" fill="#dff4ff"/><path d="M24 23L23 44" fill="none"/><path d="M12 24L12 30" fill="none" stroke="#ffffff"/><path d="M30 29L35 33M35 28L31 34" fill="none" stroke-width="2"/>`,
    ufo: `<path d="M12 23C12 12 18 8 24 8C30 8 36 12 36 23Z" fill="#9fe7ff"/><ellipse cx="24" cy="27" rx="21" ry="9" fill="#a987d8"/><circle cx="11" cy="27" r="2" fill="#ffe08a"/><circle cx="24" cy="30" r="2" fill="#ffe08a"/><circle cx="37" cy="27" r="2" fill="#ffe08a"/><path d="M15 38L12 44M24 40L24 45M33 38L36 44" fill="none" stroke="#ffd23e"/>`,
    hat: `<path d="M13 8L35 8L33 34L15 34Z" fill="#3b4a6b"/><path d="M14 25L34 25L33 33L15 33Z" fill="#ff6b6b"/><ellipse cx="24" cy="36" rx="20" ry="6" fill="#3b4a6b"/><path d="M18 13L19 20" fill="none" stroke="#8fa3cc"/>`,
    cheese: `<path d="M5 25L35 9C40 12 43 18 43 25L43 40L5 40Z" fill="#ffc93e"/><path d="M5 25L43 25" fill="none"/><circle cx="15" cy="33" r="3.5" fill="#e59a1f"/><circle cx="29" cy="32" r="4.5" fill="#e59a1f"/><circle cx="32" cy="18" r="2.5" fill="#e59a1f"/>`,
    bone: `<path d="M15 27C10 24 3 28 6 34C7 36 9 36 10 37C10 39 12 42 15 42C20 42 22 37 20 33L33 20C37 22 43 20 42 14C42 12 40 11 38 10C38 8 36 6 34 6C28 5 25 11 28 15Z" fill="#fff6e0"/>`,
    handheld: `<rect x="10" y="4" width="28" height="40" rx="5" fill="#63b49a"/><rect x="15" y="9" width="18" height="14" rx="2" fill="#dff5c8"/><path d="M16 32L22 32M19 29L19 35" fill="none"/><circle cx="31" cy="30" r="2" fill="#ff6b6b"/><circle cx="28" cy="36" r="2" fill="#ff6b6b"/>`,
    disco: `<path d="M24 2L24 9" fill="none"/><circle cx="24" cy="26" r="17" fill="#b9c8ea"/><path d="M8 20L40 20M8 32L40 32M24 9L24 43M15 12C10 22 10 31 15 40M33 12C38 22 38 31 33 40" fill="none" stroke-width="2"/><rect x="17" y="21" width="6" height="10" fill="#ff8fc4" stroke-width="1"/><rect x="26" y="13" width="6" height="6" fill="#9fe7ff" stroke-width="1"/>`,
    teddy: `<circle cx="11" cy="12" r="6.5" fill="#c98b5a"/><circle cx="37" cy="12" r="6.5" fill="#c98b5a"/><circle cx="24" cy="25" r="18" fill="#c98b5a"/><ellipse cx="24" cy="31" rx="8.5" ry="6.5" fill="#f3d9b8"/><circle cx="17" cy="21" r="1.6" fill="${I}"/><circle cx="31" cy="21" r="1.6" fill="${I}"/><path d="M22 28L26 28L24 30Z" fill="${I}"/><path d="M24 30L24 34" fill="none" stroke-width="2"/>`,
    cake: `<path d="M24 12L24 20" fill="none" stroke="#6c9bd6" stroke-width="5"/><path d="M24 3C28 7 27 11 24 11C21 11 20 7 24 3Z" fill="#ffb23e" stroke-width="2"/><rect x="6" y="20" width="36" height="22" rx="4" fill="#f7c6d6"/><path d="M6 25C6 21 8 20 11 20L37 20C40 20 42 21 42 25C42 31 36 31 35 27C34 33 27 33 26 27C25 32 18 32 17 27C15 32 6 31 6 25Z" fill="#ffffff"/>`,
    doorbell: `<path d="M24 6C14 6 12 15 12 22C12 30 9 32 7 36L41 36C39 32 36 30 36 22C36 15 34 6 24 6Z" fill="#ffc93e"/><path d="M19 37C19 44 29 44 29 37" fill="#e59a1f"/><path d="M14 17L21 21M34 17L27 21" fill="none"/><path d="M19 29L29 29" fill="none"/>`,
    /* ---- upgrades ---- */
    scoop: `<path d="M30 18L40 8" fill="none" stroke-width="9"/><path d="M30 18L40 8" fill="none" stroke="#a86b3c" stroke-width="4"/><path d="M14 16L32 34C27 42 17 45 9 43C4 40 3 27 14 16Z" fill="#c9d8ea"/><path d="M12 27C10 31 10 34 12 37" fill="none" stroke="#ffffff"/>`,
    boots: `<path d="M14 5L31 5L31 24L40 29C43 31 43 35 42 37L13 37Z" fill="#a86b3c"/><path d="M12 37L43 37L43 43L12 43Z" fill="#3b4a6b"/><path d="M13 5L32 5L32 12L13 12Z" fill="#ffffff"/><path d="M25 20L31 20M25 26L32 26" fill="none" stroke="#ffe0b0"/>`,
    mittens: `<path d="M13 34L13 18C13 3 33 3 33 18C36 13 43 15 42 21C41 27 35 29 34 34Z" fill="#ff6b6b"/><rect x="11" y="33" width="25" height="10" rx="4" fill="#ffffff"/>`,
    cocoa: `<path d="M34 20C44 18 44 34 33 33" fill="none" stroke-width="9"/><path d="M34 20C43 19 43 33 33 32" fill="none" stroke="#ffffff" stroke-width="3"/><path d="M7 15L36 15L34 36C33 43 10 43 9 36Z" fill="#ffffff"/><ellipse cx="21.5" cy="15" rx="14.5" ry="5" fill="#8a4b3a"/><path d="M8 25L35 25L34.500 31L8.500 31Z" fill="#6c9bd6" stroke-width="0"/>`,
    /* ---- power-ups ---- */
    super: `<path d="M31 17L42 6" fill="none" stroke-width="9"/><path d="M31 17L42 6" fill="none" stroke="#a86b3c" stroke-width="4"/><path d="M12 13L35 36C29 44 16 46 7 42C2 37 2 22 12 13Z" fill="#ffc93e"/><path d="M9 25C7 29 7 33 9 37" fill="none" stroke="#ffffff"/><path d="M38 24L44 24M36 30L41 34" fill="none" stroke="#ff8a3c"/>`,
    double: `<circle cx="18" cy="19" r="14" fill="#ffe08a"/><circle cx="29" cy="29" r="15" fill="#ffc93e"/><path d="M24 29L34 29M29 24L29 34" fill="none" stroke-width="4"/>`,
    shield: `<path d="M24 4L41 10L41 23C41 34 33 41 24 45C15 41 7 34 7 23L7 10Z" fill="#9fe7ff"/><path d="M24 4L41 10L41 23C41 34 33 41 24 45Z" fill="#5cb8ec"/><path d="M16 24L22 30L33 17" fill="none" stroke="#ffffff" stroke-width="5"/>`,
    /* ---- interface ---- */
    heart: `<path d="M24 42C10 32 4 25 4 17C4 6 19 4 24 14C29 4 44 6 44 17C44 25 38 32 24 42Z" fill="#ff5c6c"/><path d="M12 15C12 13 14 12 16 12" fill="none" stroke="#ffffff"/>`,
    heartOff: `<path d="M24 42C10 32 4 25 4 17C4 6 19 4 24 14C29 4 44 6 44 17C44 25 38 32 24 42Z" fill="#8fa0bd"/>`,
    coin: `<circle cx="24" cy="24" r="19" fill="#ffc93e"/><circle cx="24" cy="24" r="12" fill="#ffe08a" stroke="#d99a1c"/><path d="M24 18L24 30" fill="none" stroke="#d99a1c" stroke-width="4"/>`,
    star: `<path d="M24 4L30 17L44 19L34 29L36 43L24 36L12 43L14 29L4 19L18 17Z" fill="#ffc93e"/>`,
    starOff: `<path d="M24 4L30 17L44 19L34 29L36 43L24 36L12 43L14 29L4 19L18 17Z" fill="#cfdcea" stroke="#a9bbd1"/>`,
    house: `<path d="M9 22L9 42L39 42L39 22" fill="#f1e1c6"/><path d="M4 24L24 6L44 24Z" fill="#e86f60"/><rect x="19" y="28" width="10" height="14" fill="#9b3b35"/>`,
    flame: `<path d="M25 3C27 13 40 17 40 30C40 39 33 45 24 45C15 45 8 39 8 30C8 23 13 20 14 14C18 16 19 19 19 21C23 17 25 11 25 3Z" fill="#ff8a3c"/><path d="M25 25C30 30 32 34 30 39C28 42 20 42 18 38C16 33 23 31 25 25Z" fill="#ffe08a" stroke-width="0"/>`,
    gift: `<rect x="7" y="20" width="34" height="23" rx="3" fill="#ff6b6b"/><rect x="4" y="13" width="40" height="10" rx="3" fill="#ff8f8f"/><path d="M24 13L24 43" fill="none" stroke="#ffe08a" stroke-width="6"/><path d="M24 12C14 12 12 3 18 3C22 3 24 8 24 12C24 8 26 3 30 3C36 3 34 12 24 12Z" fill="#ffe08a"/>`,
    book: `<path d="M8 7C8 5 10 4 12 4L38 4L38 44L12 44C10 44 8 43 8 41Z" fill="#6c9bd6"/><path d="M15 4L15 44" fill="none"/><path d="M22 14L32 14M22 21L32 21" fill="none" stroke="#ffffff"/>`,
    lock: `<path d="M15 22L15 15C15 3 33 3 33 15L33 22" fill="none" stroke-width="5"/><rect x="9" y="21" width="30" height="22" rx="5" fill="#a9bbd1"/><path d="M24 29L24 35" fill="none"/>`,
    pause: `<path d="M16 10L16 38M32 10L32 38" fill="none" stroke="#ffffff" stroke-width="9"/>`,
    sound: `<path d="M6 18L14 18L25 8L25 40L14 30L6 30Z" fill="#ffffff"/><path d="M32 17C36 21 36 27 32 31M37 11C45 18 45 30 37 37" fill="none"/>`,
    mute: `<path d="M6 18L14 18L25 8L25 40L14 30L6 30Z" fill="#ffffff"/><path d="M32 18L43 30M43 18L32 30" fill="none" stroke="#e25058" stroke-width="4"/>`,
    share: `<path d="M24 29L24 7M15 15L24 6L33 15" fill="none" stroke-width="5"/><path d="M11 23L7 23L7 42L41 42L41 23L37 23" fill="none" stroke-width="5"/>`,
    retry: `<path d="M38 15C34 8 27 6 21 7C12 9 6 16 7 26C8 35 15 41 24 41C32 41 38 37 40 30" fill="none" stroke-width="5"/><path d="M40 5L40 17L28 17" fill="none" stroke-width="5"/>`,
    close: `<path d="M12 12L36 36M36 12L12 36" fill="none" stroke-width="6"/>`,
    up: `<path d="M24 5L42 24L32 24L32 42L16 42L16 24L6 24Z" fill="#7df2c0"/>`,
    next: `<path d="M17 9L32 24L17 39" fill="none" stroke-width="7"/>`,
    town: `<path d="M4 42L4 24L14 14L24 24L24 42Z" fill="#f1e1c6"/><path d="M1 25L14 11L26 25" fill="none" stroke="#6c9bd6" stroke-width="5"/><path d="M22 42L22 17L33 5L44 17L44 42Z" fill="#fff4df"/><path d="M19 18L33 3L47 18" fill="none" stroke="#e86f60" stroke-width="5"/><path d="M29 42L29 29L37 29L37 42Z" fill="#ffc93e"/>`,
    home: `<path d="M5 24L24 7L43 24M11 21L11 41L37 41L37 21" fill="none" stroke-width="5"/>`,
} as const;

export type IconName = keyof typeof ICONS;

export function iconSvg(name: string): string {
    const body = ICONS[name as IconName] ?? ICONS.gift;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
}
