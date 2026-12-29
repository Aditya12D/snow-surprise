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

/** Leaderboard mode for the Daily Mystery Street (rundot/leaderboard.config.json). */
const DAILY_BOARD = { mode: 'mystery', period: 'daily' } as const;

/**
 * Submit a finished-job score (simple mode). Daily scores go to their own
 * board, which resets each UTC day. Resolves when the attempt has settled.
 */
export async function submitScore(
    score: number,
    durationSec: number,
    metadata: Record<string, string | number> = {},
    daily = false
): Promise<void> {
    if (!sdkReady() || score <= 0) return;
    try {
        const res = await RundotGameAPI.leaderboard.submitScore({
            score: Math.round(score),
            duration: Math.max(1, Math.round(durationSec)),
            metadata,
            ...(daily ? DAILY_BOARD : {}),
        });
        if (res?.accepted) console.info('[leaderboard] score accepted, rank', res.rank);
    } catch {
        /* leaderboard unavailable */
    }
}

export interface DailyBoard {
    rows: { rank: number; name: string; score: number }[];
    myRank: number | null;
    total: number;
}

/** Today's top scores, or null when the board can't be reached. */
export async function fetchDailyBoard(): Promise<DailyBoard | null> {
    if (!sdkReady()) return null;
    try {
        const res = await RundotGameAPI.leaderboard.getPagedScores({ ...DAILY_BOARD, limit: 5 });
        return {
            rows: res.entries.map((e, i) => ({ rank: e.rank ?? i + 1, name: e.username, score: e.score })),
            myRank: res.playerRank ?? null,
            total: res.totalEntries,
        };
    } catch {
        return null;
    }
}
