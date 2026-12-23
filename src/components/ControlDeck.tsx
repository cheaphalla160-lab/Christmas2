import React from 'react';
import {
  Check,
  Download,
  Shuffle,
  Square,
} from 'lucide-react';
import {
  FIXED_VOCABULARY,
  QuizSettings,
  VocabId,
  formatTimeMMSS,
} from '../data/vocabulary';

interface ControlDeckProps {
  settings: QuizSettings;
  roundCount: number;
  totalSessionSec: number;
  isRecording: boolean;
  onUpdateSettings: (partial: Partial<QuizSettings>) => void;
  onToggleWord: (id: VocabId) => void;
  onReshuffle: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
}

const DURATION_OPTIONS = [3, 4, 5];
const COUNTDOWN_OPTIONS = [5, 8, 10, 12, 15];
const ANSWER_HOLD_OPTIONS = [3, 4, 5];

export const ControlDeck: React.FC<ControlDeckProps> = ({
  settings,
  roundCount,
  totalSessionSec,
  isRecording,
  onUpdateSettings,
  onToggleWord,
  onReshuffle,
  onStartRecording,
  onStopRecording,
}) => {
  return (
    <aside className="bg-white rounded-2xl border border-[#DCE5E0] p-5 md:p-6 flex flex-col gap-5">
      <div>
        <h2 className="text-base font-semibold text-[#162822]">课堂备课设置</h2>
        <p className="text-xs text-[#50665E] mt-1 tabular-nums">
          当前编排：{roundCount} 题 · 约 {formatTimeMMSS(totalSessionSec)}
        </p>
      </div>

      {/* Total video length 3-5 minutes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#162822]">视频总时长（3–5 分钟）</span>
          <span className="text-[#50665E] tabular-nums">{settings.targetMinutes} 分钟</span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F6F4] rounded-lg">
          {DURATION_OPTIONS.map((mins) => {
            const active = settings.targetMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => onUpdateSettings({ targetMinutes: mins })}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#1B5E42] shadow-sm'
                    : 'text-[#50665E] hover:text-[#162822]'
                }`}
              >
                {mins} 分钟
              </button>
            );
          })}
        </div>
      </div>

      {/* Countdown seconds (default 10s) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#162822]">每题思考倒计时</span>
          <span className="font-semibold text-[#C0292D] tabular-nums">
            {settings.countdownSec} 秒
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 p-1 bg-[#F2F6F4] rounded-lg">
          {COUNTDOWN_OPTIONS.map((sec) => {
            const active = settings.countdownSec === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdateSettings({ countdownSec: sec })}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-[#1B5E42] shadow-sm'
                    : 'text-[#50665E] hover:text-[#162822]'
                }`}
              >
                {sec}s
              </button>
            );
          })}
        </div>
      </div>

      {/* Answer reveal hold time */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#162822]">答案停留朗读时间</span>
          <span className="text-[#50665E] tabular-nums">{settings.answerHoldSec} 秒</span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F6F4] rounded-lg">
          {ANSWER_HOLD_OPTIONS.map((sec) => {
            const active = settings.answerHoldSec === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdateSettings({ answerHoldSec: sec })}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-[#1B5E42] shadow-sm'
                    : 'text-[#50665E] hover:text-[#162822]'
                }`}
              >
                {sec} 秒
              </button>
            );
          })}
        </div>
      </div>

      {/* Speech rate */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="speech-rate-slider" className="font-medium text-[#162822]">
            英语朗读语速
          </label>
          <span className="text-[#50665E] tabular-nums">
            {settings.speechRate.toFixed(2)}×
          </span>
        </div>
        <input
          id="speech-rate-slider"
          type="range"
          min={0.65}
          max={1.1}
          step={0.05}
          value={settings.speechRate}
          onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
          className="lesson-slider"
        />
        <div className="flex justify-between text-[11px] text-[#738A81]">
          <span>慢速跟读</span>
          <span>标准</span>
          <span>自然</span>
        </div>
      </div>

      <hr className="border-[#EDF2EF]" />

      {/* Display & audio toggles */}
      <div className="space-y-3">
        {[
          {
            key: 'voiceEnabled' as const,
            label: "自动朗读 What's this? 与答案",
          },
          {
            key: 'sfxEnabled' as const,
            label: '倒计时提示音与答案铃声',
          },
          {
            key: 'readSentence' as const,
            label: "用完整句子读出答案 (It's...)",
          },
          {
            key: 'showChinese' as const,
            label: '公布答案时显示中文释义',
          },
          {
            key: 'showPhonetic' as const,
            label: '公布答案时显示音标与音节',
          },
        ].map(({ key, label }) => {
          const checked = settings[key];
          return (
            <label
              key={key}
              className="flex items-center justify-between gap-3 text-xs text-[#162822] cursor-pointer select-none"
            >
              <span>{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onUpdateSettings({ [key]: !checked })}
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 cursor-pointer ${
                  checked ? 'bg-[#1B5E42]' : 'bg-[#D3DDD8]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    checked ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>
          );
        })}
      </div>

      <hr className="border-[#EDF2EF]" />

      {/* Included fixed words selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#162822]">参与抽题的固定单词</span>
          <span className="text-[#50665E] tabular-nums">
            {settings.enabledIds.length} / {FIXED_VOCABULARY.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {FIXED_VOCABULARY.map((item) => {
            const active = settings.enabledIds.includes(item.id);
            const isOnlyOne = active && settings.enabledIds.length === 1;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleWord(item.id)}
                disabled={isOnlyOne}
                title={isOnlyOne ? '至少保留 1 个单词' : item.zh}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#EDF5F1] text-[#1B5E42]'
                    : 'bg-[#F5F8F6] text-[#738A81] hover:text-[#162822]'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#1B5E42] text-white' : 'bg-white border border-[#CED9D3]'
                  }`}
                >
                  {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span className="truncate">{item.word}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Utility actions */}
      <div className="space-y-2 pt-1 mt-auto">
        <button
          type="button"
          onClick={onReshuffle}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F2F6F4] text-[#162822] text-sm font-medium hover:bg-[#E5ECE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          重新生成随机顺序
        </button>

        {isRecording ? (
          <button
            type="button"
            onClick={onStopRecording}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#C0292D] text-white text-sm font-semibold hover:bg-[#A32024] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Square className="w-4 h-4 fill-current" />
            停止并下载 WebM 视频
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartRecording}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#DCE5E0] text-[#162822] text-sm font-medium hover:bg-[#F5F8F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            录制并导出视频 (.webm)
          </button>
        )}
        <p className="text-[11px] leading-relaxed text-[#738A81] text-center">
          导出的 WebM 视频同步录制本轮画面与倒计时提示音；也可直接点击全屏放映上课。
        </p>
      </div>
    </aside>
  );
};
