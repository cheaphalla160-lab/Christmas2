import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  FIXED_VOCABULARY,
  QUESTION_PROMPT_LEAD_SEC,
  QuizSettings,
  VocabId,
  VocabItem,
  buildQuizQueue,
  formatTimeMMSS,
} from './data/vocabulary';
import { classroomAudio } from './utils/audio';
import {
  VIDEO_CANVAS_SIZE,
  getSupportedVideoMimeType,
  renderQuizFrameToCanvas,
} from './utils/videoExporter';
import { QuizStage, RoundPhase, SessionStatus } from './components/QuizStage';
import { ControlDeck } from './components/ControlDeck';
import { FixedFlashcardGallery } from './components/FixedFlashcardGallery';
import { QueueTimeline } from './components/QueueTimeline';

const STORAGE_KEY = 'christmas_word_quiz_settings_v1';

function loadSavedSettings(): QuizSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<QuizSettings>;
    const validIds = Array.isArray(parsed.enabledIds)
      ? parsed.enabledIds.filter((id): id is VocabId =>
          FIXED_VOCABULARY.some((v) => v.id === id)
        )
      : DEFAULT_SETTINGS.enabledIds;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      targetMinutes:
        typeof parsed.targetMinutes === 'number' &&
        parsed.targetMinutes >= 3 &&
        parsed.targetMinutes <= 5
          ? parsed.targetMinutes
          : DEFAULT_SETTINGS.targetMinutes,
      countdownSec:
        typeof parsed.countdownSec === 'number' &&
        parsed.countdownSec >= 5 &&
        parsed.countdownSec <= 15
          ? parsed.countdownSec
          : DEFAULT_SETTINGS.countdownSec,
      answerHoldSec:
        typeof parsed.answerHoldSec === 'number' &&
        parsed.answerHoldSec >= 3 &&
        parsed.answerHoldSec <= 6
          ? parsed.answerHoldSec
          : DEFAULT_SETTINGS.answerHoldSec,
      speechRate:
        typeof parsed.speechRate === 'number' &&
        parsed.speechRate >= 0.65 &&
        parsed.speechRate <= 1.15
          ? parsed.speechRate
          : DEFAULT_SETTINGS.speechRate,
      enabledIds: validIds.length > 0 ? validIds : DEFAULT_SETTINGS.enabledIds,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<QuizSettings>(loadSavedSettings);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);

  const rounds = useMemo(
    () =>
      buildQuizQueue(
        settings.enabledIds,
        settings.targetMinutes,
        settings.countdownSec,
        settings.answerHoldSec
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      settings.enabledIds,
      settings.targetMinutes,
      settings.countdownSec,
      settings.answerHoldSec,
      shuffleSeed,
    ]
  );

  const totalSessionSec = useMemo(
    () => rounds.reduce((acc, r) => acc + r.totalDurationSec, 0),
    [rounds]
  );

  const [status, setStatus] = useState<SessionStatus>('idle');
  const [currentRoundIndex, setCurrentRoundIndex] = useState<number>(0);
  const [roundElapsedSec, setRoundElapsedSec] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  // Refs to keep audio/recording triggers exact without double firing
  const lastQuestionCueRoundRef = useRef<number>(-1);
  const lastAnswerCueRoundRef = useRef<number>(-1);
  const lastTickRef = useRef<string>('');
  const roundsRef = useRef(rounds);
  const settingsRef = useRef(settings);
  const statusRef = useRef(status);
  const currentIdxRef = useRef(currentRoundIndex);
  const roundElapsedRef = useRef(roundElapsedSec);

  // WebM video recording refs
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordAudioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const isRecordingRef = useRef<boolean>(false);

  roundsRef.current = rounds;
  settingsRef.current = settings;
  statusRef.current = status;
  currentIdxRef.current = currentRoundIndex;
  roundElapsedRef.current = roundElapsedSec;
  isRecordingRef.current = isRecording;

  // Save preferences locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Preload fixed 6 illustrations into image cache for instant zero-flicker swaps & canvas recording
  useEffect(() => {
    FIXED_VOCABULARY.forEach((item) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.src = item.imageUrl;
      recordImagesRef.current.set(item.id, img);
    });
    classroomAudio.initVoices();
  }, []);

  // Auto-dismiss notice toast
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Listen to browser fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const currentRound = rounds[currentRoundIndex];
  const phase: RoundPhase =
    currentRound && roundElapsedSec >= currentRound.questionDurationSec
      ? 'answer'
      : 'question';

  const sessionElapsedSec = useMemo(() => {
    if (status === 'idle') return 0;
    if (status === 'finished') return totalSessionSec;
    const r = rounds[currentRoundIndex];
    if (!r) return 0;
    return Math.min(totalSessionSec, r.startSec + roundElapsedSec);
  }, [status, totalSessionSec, rounds, currentRoundIndex, roundElapsedSec]);

  const stopRecordingInternal = useCallback((shouldDownload = true) => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      if (!shouldDownload) {
        recordedChunksRef.current = [];
      }
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    recordAudioDestRef.current = null;
    setIsRecording(false);
  }, []);

  const triggerQuestionCue = useCallback((roundIdx: number) => {
    const s = settingsRef.current;
    const dest = recordAudioDestRef.current ?? undefined;
    lastQuestionCueRoundRef.current = roundIdx;
    lastTickRef.current = '';
    if (s.sfxEnabled) {
      classroomAudio.playQuestionCue(dest);
      // Mirror cue to live speakers if recording to separate destination
      if (dest) classroomAudio.playQuestionCue();
    }
    if (s.voiceEnabled) {
      classroomAudio.speak("What's this?", s.speechRate);
    }
  }, []);

  const triggerAnswerCue = useCallback((roundIdx: number) => {
    const s = settingsRef.current;
    const r = roundsRef.current[roundIdx];
    if (!r) return;
    const dest = recordAudioDestRef.current ?? undefined;
    lastAnswerCueRoundRef.current = roundIdx;
    if (s.sfxEnabled) {
      classroomAudio.playAnswerReveal(dest);
      if (dest) classroomAudio.playAnswerReveal();
    }
    if (s.voiceEnabled) {
      const spoken = s.readSentence ? r.vocab.sentence : r.vocab.word;
      classroomAudio.speak(spoken, s.speechRate);
    }
  }, []);

  const triggerTickCue = useCallback((roundIdx: number, remainingInt: number) => {
    const s = settingsRef.current;
    const key = `${roundIdx}-${remainingInt}`;
    if (lastTickRef.current === key) return;
    lastTickRef.current = key;
    if (!s.sfxEnabled) return;
    const dest = recordAudioDestRef.current ?? undefined;
    classroomAudio.playTick(remainingInt, dest);
    if (dest) classroomAudio.playTick(remainingInt);
  }, []);

  const renderCanvasTick = useCallback((idx: number, elapsed: number) => {
    if (!isRecordingRef.current || !recordCanvasRef.current) return;
    const ctx = recordCanvasRef.current.getContext('2d');
    const r = roundsRef.current[idx];
    if (!ctx || !r) return;
    const total = roundsRef.current.reduce((a, x) => a + x.totalDurationSec, 0);
    const currentPhase: RoundPhase =
      elapsed >= r.questionDurationSec ? 'answer' : 'question';
    renderQuizFrameToCanvas(ctx, recordImagesRef.current, {
      round: r,
      roundIdx: idx,
      totalRounds: roundsRef.current.length,
      phase: currentPhase,
      roundElapsedSec: elapsed,
      sessionElapsedSec: Math.min(total, r.startSec + elapsed),
      totalSessionSec: total,
      settings: settingsRef.current,
    });
  }, []);

  // Main high-precision animation frame playback loop
  useEffect(() => {
    if (status !== 'playing') {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = now;

      const activeRounds = roundsRef.current;
      let idx = currentIdxRef.current;
      let elapsed = roundElapsedRef.current + dt;
      const r = activeRounds[idx];

      if (!r) {
        setStatus('finished');
        return;
      }

      // Check round completion
      if (elapsed >= r.totalDurationSec) {
        idx += 1;
        elapsed = 0;
        if (idx >= activeRounds.length) {
          currentIdxRef.current = activeRounds.length - 1;
          roundElapsedRef.current = r.totalDurationSec;
          setRoundElapsedSec(r.totalDurationSec);
          setStatus('finished');
          const s = settingsRef.current;
          const dest = recordAudioDestRef.current ?? undefined;
          if (s.sfxEnabled) {
            classroomAudio.playCompleteFanfare(dest);
            if (dest) classroomAudio.playCompleteFanfare();
          }
          if (s.voiceEnabled) {
            classroomAudio.speak('Well done! Great job everyone!', s.speechRate);
          }
          if (isRecordingRef.current) {
            window.setTimeout(() => stopRecordingInternal(true), 1200);
          }
          return;
        }
        currentIdxRef.current = idx;
        roundElapsedRef.current = 0;
        setCurrentRoundIndex(idx);
        setRoundElapsedSec(0);
        triggerQuestionCue(idx);
        renderCanvasTick(idx, 0);
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      const nextRound = activeRounds[idx];
      if (nextRound) {
        // Trigger question start audio once per round
        if (lastQuestionCueRoundRef.current !== idx && elapsed < nextRound.questionDurationSec) {
          triggerQuestionCue(idx);
        }

        // Countdown ticks during the 10-second thinking period
        if (
          elapsed >= QUESTION_PROMPT_LEAD_SEC &&
          elapsed < nextRound.questionDurationSec
        ) {
          const remaining = nextRound.questionDurationSec - elapsed;
          const secInt = Math.max(1, Math.ceil(remaining));
          if (secInt <= settingsRef.current.countdownSec) {
            triggerTickCue(idx, secInt);
          }
        }

        // Trigger answer reveal audio once per round
        if (
          elapsed >= nextRound.questionDurationSec &&
          lastAnswerCueRoundRef.current !== idx
        ) {
          triggerAnswerCue(idx);
        }
      }

      roundElapsedRef.current = elapsed;
      setRoundElapsedSec(elapsed);
      renderCanvasTick(idx, elapsed);

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    status,
    triggerQuestionCue,
    triggerAnswerCue,
    triggerTickCue,
    renderCanvasTick,
    stopRecordingInternal,
  ]);

  const handleStart = useCallback(() => {
    classroomAudio.unlock();
    lastQuestionCueRoundRef.current = -1;
    lastAnswerCueRoundRef.current = -1;
    lastTickRef.current = '';
    currentIdxRef.current = 0;
    roundElapsedRef.current = 0;
    setCurrentRoundIndex(0);
    setRoundElapsedSec(0);
    setStatus('playing');
    triggerQuestionCue(0);
  }, [triggerQuestionCue]);

  const handleTogglePlayPause = useCallback(() => {
    classroomAudio.unlock();
    if (statusRef.current === 'playing') {
      classroomAudio.stopSpeech();
      setStatus('paused');
    } else if (statusRef.current === 'paused') {
      setStatus('playing');
    } else if (statusRef.current === 'finished' || statusRef.current === 'idle') {
      handleStart();
    }
  }, [handleStart]);

  const handleJumpToRound = useCallback(
    (index: number) => {
      classroomAudio.unlock();
      const clamped = Math.max(0, Math.min(roundsRef.current.length - 1, index));
      lastQuestionCueRoundRef.current = -1;
      lastAnswerCueRoundRef.current = -1;
      lastTickRef.current = '';
      currentIdxRef.current = clamped;
      roundElapsedRef.current = 0;
      setCurrentRoundIndex(clamped);
      setRoundElapsedSec(0);
      setStatus('playing');
      triggerQuestionCue(clamped);
      stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [triggerQuestionCue]
  );

  const handlePrev = useCallback(() => {
    if (currentIdxRef.current > 0) {
      handleJumpToRound(currentIdxRef.current - 1);
    } else {
      handleJumpToRound(0);
    }
  }, [handleJumpToRound]);

  const handleNext = useCallback(() => {
    if (currentIdxRef.current + 1 < roundsRef.current.length) {
      handleJumpToRound(currentIdxRef.current + 1);
    } else {
      classroomAudio.stopSpeech();
      setStatus('finished');
    }
  }, [handleJumpToRound]);

  const handleRevealNow = useCallback(() => {
    const r = roundsRef.current[currentIdxRef.current];
    if (!r) return;
    if (roundElapsedRef.current < r.questionDurationSec) {
      roundElapsedRef.current = r.questionDurationSec;
      setRoundElapsedSec(r.questionDurationSec);
      triggerAnswerCue(currentIdxRef.current);
      renderCanvasTick(currentIdxRef.current, r.questionDurationSec);
    }
  }, [triggerAnswerCue, renderCanvasTick]);

  const handleRestart = useCallback(() => {
    classroomAudio.stopSpeech();
    if (isRecordingRef.current) stopRecordingInternal(false);
    handleStart();
  }, [handleStart, stopRecordingInternal]);

  const handleReshuffle = useCallback(() => {
    classroomAudio.stopSpeech();
    if (isRecordingRef.current) stopRecordingInternal(false);
    lastQuestionCueRoundRef.current = -1;
    lastAnswerCueRoundRef.current = -1;
    lastTickRef.current = '';
    currentIdxRef.current = 0;
    roundElapsedRef.current = 0;
    setCurrentRoundIndex(0);
    setRoundElapsedSec(0);
    setShuffleSeed((s) => s + 1);
    setStatus('idle');
    setNotice('已重新生成一套均衡随机提问顺序，6 张固定插画保持不变。');
  }, [stopRecordingInternal]);

  const handleReplayAudio = useCallback(() => {
    classroomAudio.unlock();
    const r = roundsRef.current[currentIdxRef.current];
    if (!r) return;
    const text = settingsRef.current.readSentence ? r.vocab.sentence : r.vocab.word;
    classroomAudio.speak(text, settingsRef.current.speechRate);
  }, []);

  const handleSpeakCard = useCallback((item: VocabItem) => {
    classroomAudio.unlock();
    classroomAudio.speak(item.word, settingsRef.current.speechRate);
  }, []);

  const handleUpdateSettings = useCallback(
    (partial: Partial<QuizSettings>) => {
      const affectsSchedule =
        partial.targetMinutes !== undefined ||
        partial.countdownSec !== undefined ||
        partial.answerHoldSec !== undefined ||
        partial.enabledIds !== undefined;

      setSettings((prev) => ({ ...prev, ...partial }));

      if (affectsSchedule && statusRef.current !== 'idle') {
        classroomAudio.stopSpeech();
        if (isRecordingRef.current) stopRecordingInternal(false);
        lastQuestionCueRoundRef.current = -1;
        lastAnswerCueRoundRef.current = -1;
        lastTickRef.current = '';
        currentIdxRef.current = 0;
        roundElapsedRef.current = 0;
        setCurrentRoundIndex(0);
        setRoundElapsedSec(0);
        setStatus('idle');
      }
    },
    [stopRecordingInternal]
  );

  const handleToggleWord = useCallback(
    (id: VocabId) => {
      const currentIds = settingsRef.current.enabledIds;
      const exists = currentIds.includes(id);
      if (exists && currentIds.length <= 1) return;
      const nextIds = exists
        ? currentIds.filter((x) => x !== id)
        : [...currentIds, id];

      if (statusRef.current !== 'idle') {
        classroomAudio.stopSpeech();
        if (isRecordingRef.current) stopRecordingInternal(false);
        lastQuestionCueRoundRef.current = -1;
        lastAnswerCueRoundRef.current = -1;
        lastTickRef.current = '';
        currentIdxRef.current = 0;
        roundElapsedRef.current = 0;
        setCurrentRoundIndex(0);
        setRoundElapsedSec(0);
        setStatus('idle');
      }
      setSettings((prev) => ({ ...prev, enabledIds: nextIds }));
    },
    [stopRecordingInternal]
  );

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setNotice('当前浏览器环境不支持全屏 API，请按 F11 进行全屏课堂放映。');
    }
  }, []);

  const handleStartRecording = useCallback(() => {
    classroomAudio.unlock();
    if (typeof MediaRecorder === 'undefined') {
      setNotice('当前浏览器不支持网页录制导出，请使用最新版 Chrome 或 Edge 浏览器。');
      return;
    }

    const canvas = recordCanvasRef.current;
    if (!canvas) return;
    canvas.width = VIDEO_CANVAS_SIZE.width;
    canvas.height = VIDEO_CANVAS_SIZE.height;

    try {
      const videoStream = canvas.captureStream(30);
      const audioBundle = classroomAudio.createAudioDestination();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioBundle) {
        recordAudioDestRef.current = audioBundle.dest;
        tracks.push(...audioBundle.dest.stream.getAudioTracks());
      }
      const combinedStream = new MediaStream(tracks);
      const mimeType = getSupportedVideoMimeType();
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 3_500_000,
      });

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const chunks = recordedChunksRef.current;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `christmas-word-quiz-${settingsRef.current.targetMinutes}min.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
          setNotice('视频已导出为 WebM 文件（含高清插画、10秒倒计时与提示音）。');
        }
        recordedChunksRef.current = [];
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      isRecordingRef.current = true;
      setIsRecording(true);
      handleStart();
      setNotice(
        `正在实时录制本轮 ${formatTimeMMSS(totalSessionSec)} 课堂视频（含提示音，请保持本标签页在前台），播放完将自动保存。`
      );
    } catch {
      setIsRecording(false);
      setNotice('录制启动失败，请直接点击「全屏放映」用于课堂投影教学。');
    }
  }, [handleStart, totalSessionSec]);

  // Keyboard shortcuts for smooth classroom presenting
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (statusRef.current !== 'idle') handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (statusRef.current !== 'idle') handlePrev();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        if (statusRef.current === 'playing' || statusRef.current === 'paused') {
          handleRevealNow();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleUpdateSettings({ voiceEnabled: !settingsRef.current.voiceEnabled });
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePlayPause,
    handleNext,
    handlePrev,
    handleRevealNow,
    handleToggleFullscreen,
    handleUpdateSettings,
    handleRestart,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      classroomAudio.stopSpeech();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F8F6] text-[#162822] flex flex-col">
      {/* Hidden offscreen canvas used exclusively for WebM video export */}
      <canvas ref={recordCanvasRef} className="hidden" aria-hidden="true" />

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F5F8F6]/92 backdrop-blur-md border-b border-[#DCE5E0]">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#player"
            className="font-display text-xl font-bold tracking-tight text-[#162822] whitespace-nowrap shrink-0"
          >
            Christmas Quiz
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#50665E]">
            <a
              href="#player"
              className="hover:text-[#162822] transition-colors whitespace-nowrap shrink-0"
            >
              课堂放映
            </a>
            <a
              href="#flashcards"
              className="hover:text-[#162822] transition-colors whitespace-nowrap shrink-0"
            >
              固定图库
            </a>
            <a
              href="#playlist"
              className="hover:text-[#162822] transition-colors whitespace-nowrap shrink-0"
            >
              播放清单
            </a>
          </nav>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#13442F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
            全屏放映
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 md:px-8 py-6 md:py-8 space-y-12">
        {/* Non-blocking contextual notice */}
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-white border border-[#DCE5E0] text-sm text-[#162822]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="关闭提示"
              className="p-1 text-[#50665E] hover:text-[#162822] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Zone Classroom Sandbox: Dominant 16:9 Stage + Control Deck */}
        <section
          id="player"
          className="scroll-mt-20 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
        >
          <div className="xl:col-span-8 min-w-0 space-y-4">
            <QuizStage
              stageRef={stageRef}
              status={status}
              phase={phase}
              rounds={rounds}
              currentRoundIndex={currentRoundIndex}
              roundElapsedSec={roundElapsedSec}
              sessionElapsedSec={sessionElapsedSec}
              totalSessionSec={totalSessionSec}
              settings={settings}
              isFullscreen={isFullscreen}
              isRecording={isRecording}
              onStart={handleStart}
              onTogglePlayPause={handleTogglePlayPause}
              onPrev={handlePrev}
              onNext={handleNext}
              onRevealNow={handleRevealNow}
              onRestart={handleRestart}
              onReshuffle={handleReshuffle}
              onReplayAudio={handleReplayAudio}
              onToggleVoice={() =>
                handleUpdateSettings({ voiceEnabled: !settings.voiceEnabled })
              }
              onToggleFullscreen={handleToggleFullscreen}
              onScrubRound={handleJumpToRound}
              onStopRecording={() => stopRecordingInternal(true)}
            />

            {/* Concise teacher guide directly beneath stage */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#50665E] px-1">
              <span>
                教学节奏：出现固定图片 → 提问 What&apos;s this? → {settings.countdownSec} 秒醒目倒计时 → 公布答案并朗读 {settings.answerHoldSec} 秒
              </span>
              <span className="tabular-nums">
                快捷键：空格播放 · ↑ 揭晓答案 · ← / → 切题 · F 全屏
              </span>
            </div>
          </div>

          <div className="xl:col-span-4 min-w-0">
            <ControlDeck
              settings={settings}
              roundCount={rounds.length}
              totalSessionSec={totalSessionSec}
              isRecording={isRecording}
              onUpdateSettings={handleUpdateSettings}
              onToggleWord={handleToggleWord}
              onReshuffle={handleReshuffle}
              onStartRecording={handleStartRecording}
              onStopRecording={() => stopRecordingInternal(true)}
            />
          </div>
        </section>

        {/* Fixed 6-Card Illustration Library */}
        <FixedFlashcardGallery
          enabledIds={settings.enabledIds}
          onSpeakCard={handleSpeakCard}
        />

        {/* Balanced Random Queue Timeline */}
        <QueueTimeline
          rounds={rounds}
          currentRoundIndex={currentRoundIndex}
          status={status}
          totalSessionSec={totalSessionSec}
          onJumpToRound={handleJumpToRound}
          onReshuffle={handleReshuffle}
        />
      </main>

      <footer className="border-t border-[#DCE5E0] mt-8">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#50665E]">
          <span>Christmas Word Quiz · 小学英语圣诞单词备课工具</span>
          <span>Santa Claus · Christmas tree · Christmas cake · Christmas candle · Christmas bell · Christmas cookies</span>
        </div>
      </footer>
    </div>
  );
}
