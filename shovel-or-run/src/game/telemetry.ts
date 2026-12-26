/**
 * Fire-and-forget analytics + leaderboard helpers.
 * Every SDK call is guarded and try/catch'd: the game must run identically
 * (and silently) in a plain browser without the RUN host.
 */
import RundotGameAPI from '@series-inc/rundot-game-sdk/api';
import { sdkReady } from '../sdk/runSdk.ts';

export function track(event: string, data: Record<string, string | number | boolean> = {}): void {
    if (!sdkReady()) return;
    try {
        void RundotGameAPI.analytics.recordCustomEvent(event, data).catch(() => {});
    } catch {
        /* analytics unavailable */
    }
}

export function funnel(step: number, name: string, order: number): void {
    if (!sdkReady()) return;
    try {
        void RundotGameAPI.analytics.trackFunnelStep(step, name, 'play', order).catch(() => {});
    } catch {
        /* analytics unavailable */
    }
}

/** Submit a finished-job score to the default RUN leaderboard (simple mode). */
export function submitScore(score: number, durationSec: number, metadata: Record<string, string | number> = {}): void {
    if (!sdkReady() || score <= 0) return;
    try {
        void RundotGameAPI.leaderboard
            .submitScore({
                score: Math.round(score),
                duration: Math.max(1, Math.round(durationSec)),
                metadata,
            })
            .then((res) => {
                if (res && res.accepted) console.info('[leaderboard] score accepted, rank', res.rank);
            })
            .catch(() => {});
    } catch {
        /* leaderboard unavailable */
    }
}
