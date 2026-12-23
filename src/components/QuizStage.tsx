import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FIXED_VOCABULARY,
  QUESTION_PROMPT_LEAD_SEC,
  QuizRound,
  QuizSettings,
  formatTimeMMSS,
} from '../data/vocabulary';

export type SessionStatus = 'idle' | 'playing' | 'paused' | 'finished';
export type RoundPhase = 'question' | 'answer';

interface QuizStageProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  status: SessionStatus;
  phase: RoundPhase;
  rounds: QuizRound[];
  currentRoundIndex: number;
  roundElapsedSec: number;
  sessionElapsedSec: number;
  totalSessionSec: number;
  settings: QuizSettings;
  isFullscreen: boolean;
  isRecording: boolean;
  onStart: () => void;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRevealNow: () => void;
  onRestart: () => void;
  onReshuffle: () => void;
  onReplayAudio: () => void;
  onToggleVoice: () => void;
  onToggleFullscreen: () => void;
  onScrubRound: (index: number) => void;
  onStopRecording: () => void;
}

const CONFETTI_SPECS = [
  { tx: '-140px', ty: '-75px', rot: '-35deg', color: '#C0292D', delay: '0ms' },
  { tx: '138px', ty: '-82px', rot: '42deg', color: '#1B5E42', delay: '20ms' },
  { tx: '-98px', ty: '-112px', rot: '-68deg', color: '#C28E14', delay: '35ms' },
  { tx: '92px', ty: '-106px', rot: '56deg', color: '#C0292D', delay: '10ms' },
  { tx: '-165px', ty: '18px', rot: '110deg', color: '#1B5E42', delay: '40ms' },
  { tx: '165px', ty: '22px', rot: '-90deg', color: '#C28E14', delay: '25ms' },
  { tx: '-60px', ty: '88px', rot: '45deg', color: '#C28E14', delay: '15ms' },
  { tx: '64px', ty: '85px', rot: '-48deg', color: '#1B5E42', delay: '30ms' },
];

export const QuizStage: React.FC<QuizStageProps> = ({
  stageRef,
  status,
  phase,
  rounds,
  currentRoundIndex,
  roundElapsedSec,
  sessionElapsedSec,
  totalSessionSec,
  settings,
  isFullscreen,
  isRecording,
  onStart,
  onTogglePlayPause,
  onPrev,
  onNext,
  onRevealNow,
  onRestart,
  onReshuffle,
  onReplayAudio,
  onToggleVoice,
  onToggleFullscreen,
  onScrubRound,
  onStopRecording,
}) => {
  const [imgFailedMap, setImgFailedMap] = useState<Record<string, boolean>>({});
  const currentRound = rounds[currentRoundIndex];

  const handleImageError = (id: string) => {
    setImgFailedMap((prev) => ({ ...prev, [id]: true }));
  };

  // Countdown math
  const countdownElapsed = Math.max(0, roundElapsedSec - QUESTION_PROMPT_LEAD_SEC);
  const countdownRemaining = Math.max(
    0,
    Math.min(settings.countdownSec, settings.countdownSec - countdownElapsed)
  );
  const displayCountdown =
    roundElapsedSec < QUESTION_PROMPT_LEAD_SEC
      ? settings.countdownSec
      : Math.max(1, Math.ceil(countdownRemaining));
  const ringProgress =
    roundElapsedSec < QUESTION_PROMPT_LEAD_SEC
      ? 1
      : countdownRemaining / Math.max(1, settings.countdownSec);

  const ringColor =
    displayCountdown <= 3
      ? '#C0292D'
      : displayCountdown <= 5
        ? '#C28E14'
        : '#1B5E42';

  const ringRadius = 78;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - ringProgress);

  const overallProgressPct =
    totalSessionSec > 0
      ? Math.min(100, Math.max(0, (sessionElapsedSec / totalSessionSec) * 100))
      : 0;

  const answerElapsed = currentRound
    ? Math.max(0, roundElapsedSec - currentRound.questionDurationSec)
    : 0;
  const answerRemainingPct = currentRound
    ? Math.max(0, Math.min(100, (1 - answerElapsed / currentRound.answerDurationSec) * 100))
    : 0;

  const questionRemainingPct = currentRound
    ? Math.max(
        0,
        Math.min(
          100,
          ((currentRound.questionDurationSec - roundElapsedSec) /
            currentRound.questionDurationSec) *
            100
        )
      )
    : 0;

  const activeWordCount = settings.enabledIds.length || FIXED_VOCABULARY.length;

  return (
    <div
      ref={stageRef}
      className={`fullscreen-stage bg-white rounded-2xl border border-[#DCE5E0] shadow-[0_8px_30px_rgba(22,40,34,0.06)] overflow-hidden flex flex-col ${
        isFullscreen ? 'rounded-none border-none' : ''
      }`}
    >
      {/* Top subtle color indicator bar */}
      <div
        className="h-1.5 w-full transition-colors duration-300 shrink-0"
        style={{
          backgroundColor:
            status === 'idle'
              ? '#1B5E42'
              : status === 'finished'
                ? '#C28E14'
                : phase === 'answer'
                  ? '#1B5E42'
                  : ringColor,
        }}
      />

      {/* Quiet metadata header bar inside video stage */}
      <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-[#EDF2EF] text-sm shrink-0">
        <div className="flex items-center gap-2 text-[#50665E] min-w-0">
          <span className="font-semibold text-[#162822] whitespace-nowrap shrink-0 tabular-nums">
            {status === 'idle'
              ? `共 ${rounds.length} 题`
              : `第 ${Math.min(currentRoundIndex + 1, rounds.length)} / ${rounds.length} 题`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">
            {formatTimeMMSS(sessionElapsedSec)} / {formatTimeMMSS(totalSessionSec)}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline truncate">固定插画模式</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isRecording && (
            <button
              type="button"
              onClick={onStopRecording}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FDF0F0] text-[#C0292D] text-xs font-semibold hover:bg-[#FADDDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              停止并保存录像
            </button>
          )}
          {status !== 'idle' && status !== 'finished' && (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
              style={{ color: phase === 'answer' ? '#1B5E42' : '#C0292D' }}
            >
              {phase === 'answer' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  公布答案
                </>
              ) : (
                <>
                  <HelpCircle className="w-3.5 h-3.5" />
                  看图提问
                </>
              )}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? '退出全屏 (F)' : '全屏课堂放映 (F)'}
            aria-label={isFullscreen ? '退出全屏' : '全屏课堂放映'}
            className="p-1.5 rounded-lg text-[#50665E] hover:text-[#162822] hover:bg-[#F2F6F4] transition-colors cursor-pointer shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main 16:9 Canvas Stage Area */}
      <div
        className={`relative flex-1 bg-white flex flex-col justify-center ${
          isFullscreen ? 'min-h-0 px-8 lg:px-16 py-6' : 'aspect-[16/9] min-h-[360px] px-6 md:px-10 py-6'
        }`}
      >
        {/* IDLE / READY SCREEN */}
        {status === 'idle' && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-6 animate-stage-card">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 md:gap-4 w-full max-w-3xl">
              {FIXED_VOCABULARY.map((item) => {
                const isEnabled = settings.enabledIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`aspect-[4/3] rounded-xl bg-white p-1.5 flex items-center justify-center transition-opacity ${
                      isEnabled ? 'opacity-100' : 'opacity-25 grayscale'
                    }`}
                  >
                    {!imgFailedMap[item.id] ? (
                      <img
                        src={item.imageUrl}
                        alt={item.word}
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError(item.id)}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-xs font-display text-[#50665E]">{item.word}</div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 max-w-xl">
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#162822] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                What&apos;s this?
              </h1>
              <p className="text-sm sm:text-base text-[#50665E] leading-relaxed">
                使用 {activeWordCount} 张固定圣诞插画随机出题，每题{' '}
                <span className="font-semibold text-[#162822] tabular-nums">
                  {settings.countdownSec} 秒
                </span>{' '}
                倒计时后公布英语答案，总时长{' '}
                <span className="font-semibold text-[#162822] tabular-nums">
                  {formatTimeMMSS(totalSessionSec)}
                </span>
                。
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#1B5E42] text-white font-semibold text-base hover:bg-[#13442F] active:scale-[0.98] transition-all shadow-[0_6px_18px_rgba(27,94,66,0.22)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                开始播放视频
              </button>
              <button
                type="button"
                onClick={onReshuffle}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F2F6F4] text-[#162822] font-medium text-sm hover:bg-[#E6ECE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                随机换一组顺序
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE QUIZ ROUND: QUESTION + 10s COUNTDOWN OR ANSWER REVEAL */}
        {(status === 'playing' || status === 'paused') && currentRound && (
          <div className="h-full grid grid-cols-1 md:grid-cols-12 items-center gap-6 lg:gap-10">
            {/* LEFT 7 cols: Fixed Picture (exact same image every time!) */}
            <div className="md:col-span-7 flex items-center justify-center h-full min-h-[220px]">
              <div
                key={`img-${currentRoundIndex}`}
                className="w-full h-full flex items-center justify-center animate-stage-card"
              >
                {!imgFailedMap[currentRound.vocab.id] ? (
                  <img
                    src={currentRound.vocab.imageUrl}
                    alt={phase === 'answer' ? currentRound.vocab.word : 'Christmas vocabulary picture'}
                    referrerPolicy="no-referrer"
                    onError={() => handleImageError(currentRound.vocab.id)}
                    className={`w-full object-contain select-none transition-transform duration-500 ${
                      isFullscreen ? 'max-h-[68vh]' : 'max-h-[340px] lg:max-h-[420px]'
                    } ${phase === 'answer' ? 'scale-[1.03]' : 'scale-100'}`}
                  />
                ) : (
                  <div className="w-full max-w-md aspect-[4/3] rounded-2xl bg-[#F5F8F6] flex flex-col items-center justify-center gap-2 text-[#50665E]">
                    <HelpCircle className="w-12 h-12" />
                    <span className="text-sm">图片加载失败，请刷新重试</span>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT 5 cols: Question + Big 10s Timer  OR  Big Answer Reveal */}
            <div className="md:col-span-5 flex flex-col items-center justify-center text-center relative">
              {phase === 'question' ? (
                <div
                  key={`q-${currentRoundIndex}`}
                  className="flex flex-col items-center gap-5 animate-stage-card w-full"
                >
                  <div className="space-y-1.5">
                    <h2
                      className={`font-display font-bold text-[#162822] tracking-tight leading-none ${
                        isFullscreen
                          ? 'text-5xl lg:text-7xl'
                          : 'text-4xl lg:text-[3.25rem]'
                      }`}
                    >
                      What&apos;s this?
                    </h2>
                    <p
                      className={`text-[#50665E] ${
                        isFullscreen ? 'text-xl' : 'text-sm lg:text-base'
                      }`}
                    >
                      看图猜一猜，大声说出来
                    </p>
                  </div>

                  {/* Prominent circular countdown ring */}
                  <div className="relative flex items-center justify-center">
                    <svg
                      width={isFullscreen ? 260 : 200}
                      height={isFullscreen ? 260 : 200}
                      viewBox="0 0 200 200"
                      className="-rotate-90"
                    >
                      <circle
                        cx="100"
                        cy="100"
                        r={ringRadius}
                        fill="none"
                        stroke="#E9F0EC"
                        strokeWidth="16"
                      />
                      <circle
                        cx="100"
                        cy="100"
                        r={ringRadius}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="16"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        style={{ transition: 'stroke 240ms ease' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        key={displayCountdown}
                        className={`font-display font-bold tabular-nums leading-none animate-tick-pulse ${
                          isFullscreen ? 'text-8xl' : 'text-7xl'
                        }`}
                        style={{ color: ringColor }}
                      >
                        {displayCountdown}
                      </span>
                      <span className="text-xs font-semibold text-[#50665E] mt-1">
                        {status === 'paused' ? '已暂停' : '秒倒计时'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onRevealNow}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-[#1B5E42] bg-[#EDF5F1] hover:bg-[#DFEDE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    提前公布答案
                  </button>
                </div>
              ) : (
                <div
                  key={`a-${currentRoundIndex}`}
                  className="flex flex-col items-center gap-3 relative animate-answer-pop w-full"
                >
                  {/* Subtle flat confetti celebration burst */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
                  >
                    {CONFETTI_SPECS.map((c, idx) => (
                      <span
                        key={idx}
                        className="confetti-piece absolute w-2.5 h-2.5 rounded-sm"
                        style={
                          {
                            backgroundColor: c.color,
                            '--tx': c.tx,
                            '--ty': c.ty,
                            '--rot': c.rot,
                            animationDelay: c.delay,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>

                  <p
                    className={`font-display font-semibold text-[#1B5E42] ${
                      isFullscreen ? 'text-3xl lg:text-4xl' : 'text-2xl'
                    }`}
                  >
                    {currentRound.vocab.sentencePrefix}
                  </p>

                  <h2
                    className={`font-display font-bold text-[#162822] leading-tight tracking-tight ${
                      isFullscreen
                        ? 'text-5xl lg:text-7xl'
                        : 'text-3xl sm:text-4xl lg:text-5xl'
                    }`}
                    style={{ textWrap: 'balance' }}
                  >
                    {currentRound.vocab.word}!
                  </h2>

                  <div className="w-28 h-1 rounded-full bg-[#C28E14] my-1" />

                  {settings.showPhonetic && (
                    <div
                      className={`text-[#50665E] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 ${
                        isFullscreen ? 'text-xl' : 'text-sm lg:text-base'
                      }`}
                    >
                      <span>{currentRound.vocab.phonetic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentRound.vocab.syllables}</span>
                    </div>
                  )}

                  {settings.showChinese && (
                    <p
                      className={`font-semibold text-[#1B5E42] mt-1 ${
                        isFullscreen ? 'text-3xl' : 'text-xl lg:text-2xl'
                      }`}
                    >
                      {currentRound.vocab.zh}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={onReplayAudio}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDF5F1] text-[#1B5E42] text-sm font-medium hover:bg-[#DFEDE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    再读一遍
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FINISHED SCREEN */}
        {status === 'finished' && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-5 animate-answer-pop">
            <div className="w-16 h-16 rounded-full bg-[#EDF5F1] text-[#1B5E42] flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-2 max-w-lg">
              <h2 className="font-display text-4xl lg:text-5xl font-bold text-[#162822]">
                Well Done!
              </h2>
              <p className="text-base text-[#50665E]">
                太棒啦！本节共完成{' '}
                <span className="font-semibold text-[#162822] tabular-nums">
                  {rounds.length}
                </span>{' '}
                道随机提问（总时长{' '}
                <span className="font-semibold text-[#162822] tabular-nums">
                  {formatTimeMMSS(totalSessionSec)}
                </span>
                ）。
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onReshuffle}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1B5E42] text-white font-semibold hover:bg-[#13442F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                再随机练一轮
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F2F6F4] text-[#162822] font-medium hover:bg-[#E6ECE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                重播本轮顺序
              </button>
            </div>
          </div>
        )}

        {/* Phase countdown strip directly along the bottom edge of the visual stage */}
        {(status === 'playing' || status === 'paused') && (
          <div className="absolute left-0 right-0 bottom-0 h-1.5 bg-[#EDF2EF]">
            <div
              className="h-full transition-colors duration-200"
              style={{
                width: `${phase === 'question' ? questionRemainingPct : answerRemainingPct}%`,
                backgroundColor: phase === 'question' ? ringColor : '#1B5E42',
              }}
            />
          </div>
        )}
      </div>

      {/* Video Player Controls Bar */}
      <div className="px-5 py-3.5 bg-[#FAFDFB] border-t border-[#E6EDE9] shrink-0 space-y-3">
        {/* Clickable segmented timeline scrubber showing every round */}
        <div className="flex items-center gap-1" role="group" aria-label="课程题号进度条">
          {rounds.map((r, idx) => {
            const isPast = idx < currentRoundIndex || status === 'finished';
            const isCurrent = idx === currentRoundIndex && status !== 'idle' && status !== 'finished';
            const fillPct = isPast
              ? 100
              : isCurrent
                ? Math.min(100, Math.max(0, (roundElapsedSec / r.totalDurationSec) * 100))
                : 0;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onScrubRound(idx)}
                title={`跳到第 ${idx + 1} 题 (${formatTimeMMSS(r.startSec)})`}
                aria-label={`跳到第 ${idx + 1} 题`}
                className="flex-1 h-2 rounded-full bg-[#E1E9E5] overflow-hidden cursor-pointer hover:bg-[#CFDAD4] transition-colors"
              >
                <div
                  className="h-full rounded-full transition-colors"
                  style={{
                    width: `${fillPct}%`,
                    backgroundColor: isCurrent
                      ? phase === 'answer'
                        ? '#1B5E42'
                        : '#C0292D'
                      : '#1B5E42',
                    opacity: isPast ? 0.55 : 1,
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Transport buttons */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={status === 'idle'}
              aria-label="上一题"
              title="上一题 (←)"
              className="p-2 rounded-lg text-[#162822] hover:bg-[#EBF1EE] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={status === 'idle' ? onStart : onTogglePlayPause}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#13442F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {status === 'playing' ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  暂停
                </>
              ) : status === 'paused' ? (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  继续
                </>
              ) : status === 'finished' ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  重播
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  播放
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={status === 'idle' || status === 'finished'}
              aria-label="下一题"
              title="下一题 (→)"
              className="p-2 rounded-lg text-[#162822] hover:bg-[#EBF1EE] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onRestart}
              aria-label="重新开始"
              title="重新开始 (R)"
              className="p-2 rounded-lg text-[#50665E] hover:text-[#162822] hover:bg-[#EBF1EE] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#50665E] tabular-nums">
            <span>总进度 {Math.round(overallProgressPct)}%</span>
            <span aria-hidden="true">·</span>
            <span>空格播放/暂停</span>
            <span aria-hidden="true">·</span>
            <span>F 全屏</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleVoice}
              title={settings.voiceEnabled ? '关闭英文朗读 (M)' : '开启英文朗读 (M)'}
              aria-label={settings.voiceEnabled ? '关闭英文朗读' : '开启英文朗读'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.voiceEnabled
                  ? 'text-[#1B5E42] bg-[#EDF5F1] hover:bg-[#DFEDE6]'
                  : 'text-[#50665E] bg-[#F2F6F4] hover:bg-[#E6ECE9]'
              }`}
            >
              {settings.voiceEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {settings.voiceEnabled ? '朗读开' : '朗读关'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
