/**
 * Asset manifest — the single place that lists what gets loaded and when.
 *
 * Shovel or Run! draws every sprite procedurally (Pixi Graphics) and
 * synthesizes its sound effects with WebAudio, so there are no image or audio
 * files to warm before the first frame. The manifest keeps the two-tier shape
 * so new assets (sub-screen art, seasonal skins, ...) can be dropped in later:
 *
 *   - 'critical'  — awaited during the loading screen.
 *   - 'deferred'  — fire-and-forget background load after boot.
 *
 * Keep 'critical' small: every asset here delays first interaction.
 */
import type { AssetsManifest, UnresolvedAsset } from 'pixi.js';

export interface Manifest extends AssetsManifest {
    bundles: { name: string; assets: UnresolvedAsset[] }[];
}

export const MANIFEST: Manifest = {
    bundles: [
        {
            name: 'critical',
            assets: [],
        },
        {
            name: 'deferred',
            assets: [],
        },
    ],
};

// Empty bundles are skipped so an unused tier never errors.
export const CRITICAL_BUNDLES: string[] = MANIFEST.bundles
    .filter((b) => b.name !== 'deferred' && b.assets.length > 0)
    .map((b) => b.name);

export const DEFERRED_BUNDLES: string[] = MANIFEST.bundles
    .filter((b) => b.name === 'deferred' && b.assets.length > 0)
    .map((b) => b.name);
