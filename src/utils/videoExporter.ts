import {
  QUESTION_PROMPT_LEAD_SEC,
  QuizRound,
  QuizSettings,
  formatTimeMMSS,
} from '../data/vocabulary';

export interface CanvasRenderState {
  round: QuizRound;
  roundIdx: number;
  totalRounds: number;
  phase: 'question' | 'answer';
  roundElapsedSec: number;
  sessionElapsedSec: number;
  totalSessionSec: number;
  settings: QuizSettings;
}

const WIDTH = 1280;
const HEIGHT = 720;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderQuizFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  imageCache: Map<string, HTMLImageElement>,
  state: CanvasRenderState
): void {
  const {
    round,
    roundIdx,
    totalRounds,
    phase,
    roundElapsedSec,
    sessionElapsedSec,
    totalSessionSec,
    settings,
  } = state;

  // Clean classroom daylight background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle decorative border bar at top
  ctx.fillStyle = phase === 'answer' ? '#1B5E42' : '#C0292D';
  ctx.fillRect(0, 0, WIDTH, 8);

  // Quiet top metadata
  ctx.font = '600 22px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.fillStyle = '#50665E';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `第 ${roundIdx + 1} / ${totalRounds} 题  ·  ${formatTimeMMSS(sessionElapsedSec)} / ${formatTimeMMSS(totalSessionSec)}`,
    48,
    46
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = phase === 'answer' ? '#1B5E42' : '#C0292D';
  ctx.fillText(
    phase === 'answer' ? '公布答案 · Answer' : "提问 · What's this?",
    WIDTH - 48,
    46
  );

  // Soft hairline under header
  ctx.fillStyle = '#E5ECE8';
  ctx.fillRect(48, 76, WIDTH - 96, 1.5);

  // Fixed illustration on the left side (never changes for the same word)
  const img = imageCache.get(round.vocab.id);
  const imgBoxX = 64;
  const imgBoxY = 108;
  const imgBoxW = 640;
  const imgBoxH = 490;

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.min(imgBoxW / img.naturalWidth, imgBoxH / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = imgBoxX + (imgBoxW - drawW) / 2;
    const drawY = imgBoxY + (imgBoxH - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else {
    ctx.fillStyle = '#F5F8F6';
    drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxW, imgBoxH, 24);
    ctx.fill();
  }

  // Right column center X
  const rightCenterX = 965;

  if (phase === 'question') {
    const rawRemaining =
      round.questionDurationSec - Math.max(0, roundElapsedSec);
    const countdownElapsed = Math.max(0, roundElapsedSec - QUESTION_PROMPT_LEAD_SEC);
    const countdownRemaining = Math.max(
      0,
      Math.min(settings.countdownSec, settings.countdownSec - countdownElapsed)
    );
    const displayNum =
      roundElapsedSec < QUESTION_PROMPT_LEAD_SEC
        ? settings.countdownSec
        : Math.max(1, Math.ceil(countdownRemaining));
    const progress =
      roundElapsedSec < QUESTION_PROMPT_LEAD_SEC
        ? 1
        : countdownRemaining / Math.max(1, settings.countdownSec);

    const ringColor =
      displayNum <= 3 ? '#C0292D' : displayNum <= 5 ? '#C28E14' : '#1B5E42';

    // Headline: What's this?
    ctx.textAlign = 'center';
    ctx.font = '700 72px "Fredoka", "PingFang SC", sans-serif';
    ctx.fillStyle = '#162822';
    ctx.fillText("What's this?", rightCenterX, 178);

    ctx.font = '500 24px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillStyle = '#50665E';
    ctx.fillText('仔细看图，大声说出英语单词', rightCenterX, 232);

    // Circular Countdown Ring
    const cx = rightCenterX;
    const cy = 416;
    const radius = 122;

    // Background circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#E8EFEA';
    ctx.lineWidth = 20;
    ctx.stroke();

    // Active progress arc
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + Math.PI * 2 * Math.max(0, progress);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Giant digit
    ctx.font = '700 128px "Fredoka", sans-serif';
    ctx.fillStyle = ringColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(displayNum), cx, cy + 4);

    // Subtle unit label
    ctx.font = '600 22px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillStyle = '#50665E';
    ctx.fillText('秒', cx, cy + 78);

    // Bottom phase progress bar
    const overallRatio = Math.max(
      0,
      Math.min(1, rawRemaining / round.questionDurationSec)
    );
    ctx.fillStyle = '#ECF1EE';
    ctx.fillRect(48, HEIGHT - 56, WIDTH - 96, 12);
    ctx.fillStyle = ringColor;
    ctx.fillRect(48, HEIGHT - 56, (WIDTH - 96) * overallRatio, 12);
  } else {
    // ANSWER REVEAL
    ctx.textAlign = 'center';
    ctx.font = '600 40px "Fredoka", "PingFang SC", sans-serif';
    ctx.fillStyle = '#1B5E42';
    ctx.fillText(round.vocab.sentencePrefix, rightCenterX, 232);

    // Big bold vocabulary word
    const word = round.vocab.word;
    const fontSize = word.length > 14 ? 58 : word.length > 12 ? 64 : 74;
    ctx.font = `700 ${fontSize}px "Fredoka", "PingFang SC", sans-serif`;
    ctx.fillStyle = '#162822';
    ctx.fillText(word + '!', rightCenterX, 326);

    // Accent underline
    ctx.fillStyle = '#C28E14';
    drawRoundedRect(ctx, rightCenterX - 140, 376, 280, 6, 3);
    ctx.fill();

    let nextY = 426;
    if (settings.showPhonetic) {
      ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#50665E';
      ctx.fillText(`${round.vocab.phonetic}  ·  ${round.vocab.syllables}`, rightCenterX, nextY);
      nextY += 56;
    }

    if (settings.showChinese) {
      ctx.font = '600 38px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      ctx.fillStyle = '#1B5E42';
      ctx.fillText(round.vocab.zh, rightCenterX, nextY);
    }

    // Bottom answer hold bar
    const answerElapsed = Math.max(0, roundElapsedSec - round.questionDurationSec);
    const holdRatio = Math.max(
      0,
      Math.min(1, 1 - answerElapsed / round.answerDurationSec)
    );
    ctx.fillStyle = '#ECF1EE';
    ctx.fillRect(48, HEIGHT - 56, WIDTH - 96, 12);
    ctx.fillStyle = '#1B5E42';
    ctx.fillRect(48, HEIGHT - 56, (WIDTH - 96) * holdRatio, 12);
  }

  // Footer micro-caption inside video frame
  ctx.font = '500 18px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.fillStyle = '#738A81';
  ctx.textAlign = 'left';
  ctx.fillText('Christmas Word Quiz · 固定插画课堂视频', 48, HEIGHT - 24);
  ctx.textAlign = 'right';
  ctx.fillText(
    phase === 'answer' ? round.vocab.word : `${settings.countdownSec} 秒看图猜词`,
    WIDTH - 48,
    HEIGHT - 24
  );
}

export function getSupportedVideoMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

export const VIDEO_CANVAS_SIZE = { width: WIDTH, height: HEIGHT };
