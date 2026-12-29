/**
 * Small guarded wrappers around RUN host features: trusted clock, haptics,
 * sharing and launch intent. All are silent no-ops outside the host.
 */
import RundotGameAPI from '@series-inc/rundot-game-sdk/api';
import { sdkReady } from '../sdk/runSdk.ts';
import { dayKeyOf, itemById } from './content.ts';
import { track } from './telemetry.ts';
import type { JobResult } from '../state/store.ts';

let clockOffset = 0;

/** Learn the server clock so everyone shares the same "today". */
export async function syncClock(): Promise<void> {
    if (!sdkReady()) return;
    try {
        const { serverTime } = await RundotGameAPI.requestTimeAsync();
        if (Number.isFinite(serverTime)) clockOffset = serverTime - Date.now();
    } catch {
        /* keep the device clock */
    }
}

/** Today's UTC day key. */
export function today(): string {
    return dayKeyOf(Date.now() + clockOffset);
}

/** Hours until the next daily street (UTC midnight), at least 1. */
export function hoursToNextDay(): number {
    const now = Date.now() + clockOffset;
    return Math.max(1, Math.ceil((86_400_000 - (now % 86_400_000)) / 3_600_000));
}

type HapticStyle = Parameters<typeof RundotGameAPI.triggerHapticAsync>[0];

export function buzz(style: `${HapticStyle}`): void {
    if (!sdkReady()) return;
    try {
        void RundotGameAPI.triggerHapticAsync(style as HapticStyle).catch(() => {});
    } catch {
        /* no haptics */
    }
}

/** True when the game was opened from a shared Daily Mystery Street link. */
export async function launchedForDaily(): Promise<boolean> {
    if (!sdkReady()) return false;
    try {
        const intent = await RundotGameAPI.app.resolveLaunchIntent({ maxWaitMs: 800 });
        return intent.kind === 'share' && intent.params?.open === 'daily';
    } catch {
        return false;
    }
}

/** One-line brag about a run: weirdest find first, then what the snow did. */
export function bragLine(r: JobResult): string {
    const last = r.foundThisRun[r.foundThisRun.length - 1];
    const name = last ? itemById(last).name : '';
    const dug = last ? `dug up ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}` : `cleared snow on ${r.jobName}`;
    const then =
        r.house === 'bonked'
            ? 'BONKED a living house'
            : r.lastHit === 'house'
              ? 'got flattened by a house'
              : r.house === 'chased'
                ? 'got chased by a house'
                : r.success
                  ? `made ${r.total} tips`
                  : 'the snow won';
    return `I ${dug} and ${then}!`;
}

/** Native share sheet on phones, copies the link on web. False if unavailable. */
export async function shareRun(r: JobResult): Promise<boolean> {
    if (!sdkReady()) return false;
    try {
        await RundotGameAPI.social.shareLinkAsync({
            shareParams: r.daily ? { open: 'daily' } : { open: 'game' },
            metadata: {
                title: bragLine(r),
                description: r.daily
                    ? `${r.total} tips on today's Mystery Street. Can you beat it?`
                    : 'A cozy snow-clearing job where the snow fights back.',
            },
        });
        track('share_tapped', { job: r.jobId, house: r.house });
        return true;
    } catch {
        return false;
    }
}
