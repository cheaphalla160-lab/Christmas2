import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { FIXED_VOCABULARY, VocabId, VocabItem } from '../data/vocabulary';

interface FixedFlashcardGalleryProps {
  enabledIds: VocabId[];
  onSpeakCard: (item: VocabItem) => void;
}

export const FixedFlashcardGallery: React.FC<FixedFlashcardGalleryProps> = ({
  enabledIds,
  onSpeakCard,
}) => {
  const [activeId, setActiveId] = useState<VocabId | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const handleClick = (item: VocabItem) => {
    setActiveId(item.id);
    onSpeakCard(item);
    window.setTimeout(() => {
      setActiveId((prev) => (prev === item.id ? null : prev));
    }, 900);
  };

  return (
    <section id="flashcards" className="scroll-mt-20 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#DCE5E0] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#162822]">
            固定插画图库
          </h2>
          <p className="text-sm text-[#50665E] mt-1">
            整节 3–5 分钟视频始终复用以下 6 张完全相同的图片，帮助低年级学生建立稳定图像记忆。点击任意卡片即可试听标准发音。
          </p>
        </div>
        <span className="text-xs text-[#50665E] tabular-nums shrink-0">
          6 张固定素材 · 点击朗读
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {FIXED_VOCABULARY.map((item, idx) => {
          const isIncluded = enabledIds.includes(item.id);
          const isSpeaking = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleClick(item)}
              className={`group text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer flex flex-col gap-3 ${
                isSpeaking
                  ? 'border-[#1B5E42] shadow-[0_6px_20px_rgba(27,94,66,0.14)] -translate-y-0.5'
                  : 'border-[#DCE5E0] hover:border-[#B8C9C0] hover:shadow-[0_4px_16px_rgba(22,40,34,0.06)]'
              } ${isIncluded ? 'opacity-100' : 'opacity-55'}`}
            >
              <div className="aspect-[4/3] w-full rounded-xl bg-white overflow-hidden flex items-center justify-center p-2">
                {!imgErrors[item.id] ? (
                  <img
                    src={item.imageUrl}
                    alt={`${item.word}（${item.zh}）`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <span className="font-display text-lg text-[#50665E]">
                    {item.word}
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-3 pt-1 border-t border-[#F0F4F2]">
                <div className="min-w-0">
                  <div className="font-display text-lg font-semibold text-[#162822] leading-snug">
                    {idx + 1}. {item.word}
                  </div>
                  <div className="text-xs text-[#50665E] mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>{item.zh}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.phonetic}</span>
                    {!isIncluded && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>暂不抽题</span>
                      </>
                    )}
                  </div>
                </div>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors ${
                    isSpeaking
                      ? 'bg-[#1B5E42] text-white'
                      : 'bg-[#F2F6F4] text-[#1B5E42] group-hover:bg-[#E2ECE7]'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
