import React from 'react';
import { Shuffle } from 'lucide-react';
import { QuizRound, formatTimeMMSS } from '../data/vocabulary';
import type { SessionStatus } from './QuizStage';

interface QueueTimelineProps {
  rounds: QuizRound[];
  currentRoundIndex: number;
  status: SessionStatus;
  totalSessionSec: number;
  onJumpToRound: (index: number) => void;
  onReshuffle: () => void;
}

export const QueueTimeline: React.FC<QueueTimelineProps> = ({
  rounds,
  currentRoundIndex,
  status,
  totalSessionSec,
  onJumpToRound,
  onReshuffle,
}) => {
  return (
    <section id="playlist" className="scroll-mt-20 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#DCE5E0] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#162822]">
            本轮随机播放清单
          </h2>
          <p className="text-sm text-[#50665E] mt-1 tabular-nums">
            共 {rounds.length} 道提问 · 预计总时长 {formatTimeMMSS(totalSessionSec)} · 已自动均衡词频且相邻不重复，点击任意题号可直接跳转播放。
          </p>
        </div>
        <button
          type="button"
          onClick={onReshuffle}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#DCE5E0] text-sm font-medium text-[#162822] hover:bg-[#F5F8F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Shuffle className="w-4 h-4" />
          重新打乱
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#DCE5E0] overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0">
          {rounds.map((round, idx) => {
            const isCurrent =
              status !== 'idle' &&
              status !== 'finished' &&
              idx === currentRoundIndex;
            const isDone =
              status === 'finished' ||
              (status !== 'idle' && idx < currentRoundIndex);

            return (
              <button
                key={`${round.roundIndex}-${round.vocab.id}`}
                type="button"
                onClick={() => onJumpToRound(idx)}
                className={`flex items-center gap-3 px-4 py-3.5 text-left transition-colors border-b border-r border-[#EFF3F1] cursor-pointer ${
                  isCurrent
                    ? 'bg-[#EDF5F1]'
                    : 'hover:bg-[#F7FAF8]'
                }`}
              >
                <div className="w-12 h-9 rounded-md bg-white flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                  <img
                    src={round.vocab.imageUrl}
                    alt={round.vocab.word}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain ${
                      isDone ? 'opacity-65' : 'opacity-100'
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#50665E] tabular-nums">
                    <span className={isCurrent ? 'font-semibold text-[#1B5E42]' : ''}>
                      第 {idx + 1} 题
                    </span>
                    <span>{formatTimeMMSS(round.startSec)}</span>
                  </div>
                  <div
                    className={`font-display text-sm truncate mt-0.5 ${
                      isCurrent
                        ? 'font-semibold text-[#1B5E42]'
                        : isDone
                          ? 'font-medium text-[#50665E]'
                          : 'font-medium text-[#162822]'
                    }`}
                  >
                    {round.vocab.word}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
