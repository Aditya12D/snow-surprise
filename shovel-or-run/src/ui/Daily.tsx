/** Daily street UI: entry button and today's top scores. */
import { useEffect, useState } from 'react';
import { DAILY_ID, previousDay } from '../game/content.ts';
import { hoursToNextDay, today } from '../game/host.ts';
import { sfx } from '../game/audio.ts';
import { fetchDailyBoard, track, type DailyBoard } from '../game/telemetry.ts';
import { playJob, useStore } from '../state/store.ts';
import Icon from './Icon.tsx';

/** Hidden until the first job is done (one lesson at a time). */
export function DailyButton({ from }: { from: string }) {
    const daily = useStore((s) => s.save.daily);
    const jobsDone = useStore((s) => s.save.jobsDone);
    if (jobsDone < 1) return null;
    const day = today();
    const done = daily.last === day;
    const streak = done || daily.last === previousDay(day) ? daily.streak : 0;
    return (
        <button
            type="button"
            className="btn flex w-full items-center gap-2.5 bg-[#8f78e6] px-3.5 py-2.5 text-left text-lg text-white"
            onClick={() => {
                sfx.unlock();
                sfx.click();
                track('daily_opened', { from, streak });
                playJob(DAILY_ID);
            }}
        >
            <Icon name="gift" className="h-8 w-8" />
            <span className="min-w-0 flex-1 truncate">Daily street</span>
            {done && (
                <span className="flex items-center gap-1 text-base tabular-nums">
                    <Icon name="clock" />
                    {hoursToNextDay()}h
                </span>
            )}
            {streak > 0 && (
                <span className="flex items-center gap-0.5 tabular-nums">
                    <Icon name="flame" />
                    {streak}
                </span>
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
    const listed = board.rows.some((r) => r.rank === board.myRank);
    return (
        <div className="mt-4 font-body text-[15px] font-bold tabular-nums">
            {board.rows.map((r) => (
                <div key={r.rank} className={`flex gap-2 rounded-lg px-2 py-0.5 ${r.rank === board.myRank ? 'bg-sun' : ''}`}>
                    <span className="w-5">{r.rank}</span>
                    <span className="min-w-0 flex-1 truncate">{r.name}</span>
                    <span>{r.score}</span>
                </div>
            ))}
            {!listed && board.myRank !== null && <div className="mt-1 rounded-lg bg-sun px-2 py-0.5">You: {board.myRank}</div>}
        </div>
    );
}
