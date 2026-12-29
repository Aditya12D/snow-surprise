import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App.tsx';
import { store } from './state/store.ts';
import { initSdk, registerLifecycles } from './sdk/runSdk.ts';
import { warmAssets } from './assets/preload.ts';
import { loadSave, flushSaveNow } from './game/save.ts';
import { DAILY_ID, JOBS } from './game/content.ts';
import { syncClock, launchedForDaily } from './game/host.ts';
import { sfx } from './game/audio.ts';
import { funnel, track } from './game/telemetry.ts';
import './styles/app.css';

/**
 * Boot sequence. The ORDER here matters — it's the pattern production RUN
 * games use. Keep the numbered steps in this order; add your own work at the
 * marked points.
 */
async function boot() {
    // 1. SDK readiness first. The SDK starts itself on import; this checks
    //    that the RUN host answered. Never throws (local dev outside the host).
    await initSdk();

    // 2. Load persisted progress BEFORE first render, so the first screen
    //    reflects real progress instead of popping in after a beat.
    const save = await loadSave();
    sfx.setMuted(!save.soundOn);
    const startJob = Math.max(1, Math.min(JOBS.length, save.currentJob, save.unlocked));
    store.patch({ save, jobId: startJob });
    if (save.currentJob !== startJob) store.patch({ save: { ...save, currentJob: startJob } });

    // Fire now, read at step 6: neither may delay boot.
    void syncClock();
    let openDaily = false;
    void launchedForDaily().then((yes) => (openDaily = yes));

    // 3. Mount React. `phase` starts at 'loading', so this paints the
    //    loading screen (progress bar at 0%).
    createRoot(document.getElementById('root')!).render(
        <React.StrictMode>
            <App />
        </React.StrictMode>
    );

    // 4. Lift the boot cover once the loading screen has actually painted
    //    (double-rAF = after the next rendered frame). Asset warming continues
    //    behind it — the player watches the progress bar, not a black screen.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            const cover = document.getElementById('boot-cover');
            if (!cover) return;
            cover.classList.add('hidden');
            setTimeout(() => cover.remove(), 400); // matches the CSS transition
        });
    });

    // 5. Warm all critical assets (see src/assets/manifest.ts) and wait for
    //    the bundled fonts so canvas text never swaps mid-frame.
    await warmAssets((p) => store.patch({ loadProgress: p }));

    // 6. Loading done — straight into play, not the menu. Games that open on
    //    gameplay retain far better than games that open on a title screen or
    //    a Play button; the menu stays reachable from pause / complete / quit.
    //    A shared "daily" link opens today's street, but only for players who
    //    already know the ropes; newcomers start on Job 1.
    if (openDaily && save.jobsDone > 0) store.patch({ jobId: DAILY_ID });
    store.patch({ phase: 'playing' });

    // Audio needs a user gesture on most browsers: unlock on the first one.
    const unlockAudio = () => sfx.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    // 7. Host lifecycle hooks. Registered AFTER boot so handlers never race
    //    half-initialized state. onPause is the save point (RUN sends it
    //    whenever the player leaves); callbacks are not awaited.
    registerLifecycles({
        onPause: () => {
            store.patch({ paused: true });
            flushSaveNow(store.get().save);
        },
        onResume: () => {
            store.patch({ paused: false });
            sfx.unlock();
        },
        onSleep: () => {
            flushSaveNow(store.get().save);
        },
        onQuit: () => {
            flushSaveNow(store.get().save);
        },
    });

    // 8. Post-boot, fire-and-forget work — analytics only, never blocking.
    track('game_loaded', { jobs_done: save.jobsDone, unlocked: save.unlocked, runs: save.runs });
    funnel(1, 'game_loaded', 1);
}

if (document.readyState === 'complete') boot();
else window.addEventListener('load', boot);
