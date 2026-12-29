/** Daily Mystery Street UI: menu/result entry button and today's top scores. */
import { useEffect, useState } from 'react';
import { DAILY_ID, dailyJob, previousDay } from '../game/content.ts';
import { hoursToNextDay, today } from '../game/host.ts';
import { sfx } from '../game/audio.ts';
import { fetchDailyBoard, track, type DailyBoard } from '../game/telemetry.ts';
import { playJob, useStore } from '../state/store.ts';

/** Big entry button. Hidden until the first job is done (one lesson at a time). */
export function DailyButton({ from }: { from: string }) {
    const daily = useStore((s) => s.save.daily);
    const jobsDone = useStore((s) => s.save.jobsDone);
    if (jobsDone < 1) return null;
    const day = today();
    const done = daily.last === day;
    const alive = done || daily.last === previousDay(day);
    const streak = alive ? daily.streak : 0;
    return (
        <button
            type="button"
            className="pointer-events-auto flex w-full select-none items-center gap-2.5 rounded-2xl bg-[#6d4bd8] px-3 py-2.5 text-left font-game text-white shadow-[0_4px_0_#4a2fa3] transition-all duration-75 active:translate-y-[3px] active:shadow-[0_1px_0_#4a2fa3]"
            onClick={() => {
                sfx.unlock();
                sfx.click();
                track('daily_opened', { from, streak });
                playJob(DAILY_ID);
            }}
        >
            <span className="text-3xl leading-none">🎁</span>
            <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold tracking-[0.18em] text-white/75">
                    {done ? `CLEARED! NEW STREET IN ${hoursToNextDay()}H` : "TODAY'S MYSTERY STREET"}
                </span>
                <span className="block truncate text-[17px] font-bold leading-tight">{dailyJob(day).name}</span>
            </span>
            {streak > 0 && (
                <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-sm font-bold">🔥 {streak}</span>
            )}
        </button>
    );
}

export function DailyBoardCard() {
    const seq = useStore((s) => s.boardSeq);
    const [board, setBoard] = useState<DailyBoard | null>(null);
    useEffect(() => {
        let live = true;
        void fetchDailyBoard().then((b) => live && setBoard(b));
        return () => {
            live = false;
        };
    }, [seq]);
    if (!board || board.rows.length === 0) return null;
    return (
        <div className="mt-2 rounded-2xl bg-[#efeaff] p-3 font-body text-[14px] font-bold">
            <div className="mb-1 flex justify-between font-game text-[11px] tracking-[0.14em] text-[#5a3cc0]">
                <span>TODAY'S BEST</span>
                {board.myRank !== null && (
                    <span>
                        YOU: #{board.myRank} OF {board.total}
                    </span>
                )}
            </div>
            {board.rows.map((r) => (
                <div
                    key={r.rank}
                    className={`flex justify-between gap-2 ${r.rank === board.myRank ? 'text-[#5a3cc0]' : 'text-inksoft'}`}
                >
                    <span className="min-w-0 truncate">
                        {r.rank}. {r.name}
                    </span>
                    <span className="tabular-nums">{r.score}</span>
                </div>
            ))}
        </div>
    );
}
