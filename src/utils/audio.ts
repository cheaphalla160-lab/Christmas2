/**
 * Classroom Audio & Speech Synthesis Engine
 * Uses Web Audio API for warm festive chimes & gentle countdown ticks,
 * and Web Speech API for clear elementary English pronunciation.
 */

class ClassroomAudio {
  private ctx: AudioContext | null = null;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private voiceLoaded = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    this.initVoices();
  }

  public initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      const priorityPatterns = [
        /Samantha/i,
        /Google US English/i,
        /Microsoft Aria/i,
        /Microsoft Jenny/i,
        /Karen/i,
        /Moira/i,
        /Google UK English Female/i,
        /en-US/i,
        /en-GB/i,
        /^en/i,
      ];
      for (const pattern of priorityPatterns) {
        const match = voices.find((v) => pattern.test(v.name) || pattern.test(v.lang));
        if (match) {
          this.preferredVoice = match;
          break;
        }
      }
      this.voiceLoaded = true;
    };

    load();
    if (!this.voiceLoaded) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  public playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    startOffset = 0,
    destination?: AudioNode
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(destination ?? ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Soft wooden marimba-like countdown tick (slightly higher on final 3 seconds) */
  public playTick(remainingSeconds: number, destination?: AudioNode): void {
    if (remainingSeconds <= 3) {
      this.playTone(remainingSeconds === 1 ? 1046.5 : 880, 0.14, 'triangle', 0.16, 0, destination);
    } else {
      this.playTone(587.3, 0.075, 'sine', 0.08, 0, destination);
    }
  }

  /** Light festive two-note question cue when a new picture appears */
  public playQuestionCue(destination?: AudioNode): void {
    this.playTone(523.25, 0.18, 'triangle', 0.11, 0, destination); // C5
    this.playTone(659.25, 0.24, 'triangle', 0.12, 0.11, destination); // E5
  }

  /** Bright sleigh-bell style major chord chime when the answer is revealed */
  public playAnswerReveal(destination?: AudioNode): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((n, idx) => {
      this.playTone(n, 0.42, 'triangle', 0.11, idx * 0.065, destination);
      // subtle sparkle overtone
      this.playTone(n * 2, 0.26, 'sine', 0.04, idx * 0.065, destination);
    });
  }

  /** Cheerful celebratory melody when the 3-5 min lesson finishes */
  public playCompleteFanfare(destination?: AudioNode): void {
    const sequence: Array<[number, number, number]> = [
      [523.25, 0, 0.2],
      [659.25, 0.14, 0.2],
      [783.99, 0.28, 0.22],
      [1046.5, 0.44, 0.55],
      [783.99, 0.65, 0.25],
      [1046.5, 0.85, 0.7],
    ];
    for (const [freq, offset, dur] of sequence) {
      this.playTone(freq, dur, 'triangle', 0.12, offset, destination);
    }
  }

  public stopSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
  }

  public speak(text: string, rate = 0.88, onEnd?: () => void): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    this.initVoices();
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1.05;
    if (this.preferredVoice) {
      utterance.voice = this.preferredVoice;
    }
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
  }

  public createAudioDestination(): {
    ctx: AudioContext;
    dest: MediaStreamAudioDestinationNode;
  } | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const dest = ctx.createMediaStreamDestination();
    return { ctx, dest };
  }
}

export const classroomAudio = new ClassroomAudio();
