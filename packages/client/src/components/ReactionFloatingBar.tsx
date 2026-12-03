import { useEffect, useRef, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { cabinReactions, QUICK_CHAT_PRESETS, type QuickChatPhraseId } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  onSendReaction: (emoji: string) => void;
  onSendQuickChat?: (phraseId: QuickChatPhraseId) => void;
  cooldownSeconds?: number;
}

const reactionNames: Record<string, Record<'en' | 'vi' | 'ko' | 'zh', string>> = {
  '🚢': { en: 'vessel', vi: 'tàu biển', ko: '선박', zh: '货轮' },
  '📦': { en: 'container', vi: 'kiện hàng', ko: '컨테이너', zh: '集装箱' },
  '💸': { en: 'cash', vi: 'tiền bay', ko: '현금', zh: '资金' },
  '👏': { en: 'applause', vi: 'tràng pháo tay', ko: '박수', zh: '掌声' },
  '🔥': { en: 'fire', vi: 'ngọn lửa', ko: '불꽃', zh: '火焰' },
  '🛟': { en: 'lifebuoy', vi: 'phao cứu sinh', ko: '구명부환', zh: '救生圈' },
};

export function ReactionFloatingBar({ onSendReaction, onSendQuickChat, cooldownSeconds = 0 }: Props) {
  const { lang, pick } = useI18n();
  const isCoolingDown = cooldownSeconds > 0;
  const [chatOpen, setChatOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chatOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setChatOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [chatOpen]);

  const reactionsLabel = pick({ en: 'Reactions', vi: 'Biểu cảm', ko: '반응', zh: '表情互动' });
  const quickChatLabel = pick({ en: 'Quick Chat', vi: 'Câu thoại nhanh', ko: '빠른 채팅', zh: '快捷短语' });

  return (
    <div ref={wrapRef} className="table-reactions relative" role="group" aria-label={reactionsLabel}>
      <span className="chart-reaction-label">
        {reactionsLabel}
        {isCoolingDown && (
          <span className="chart-reaction-cooldown" aria-live="polite">
            {pick({ en: `${cooldownSeconds}s`, vi: `Chờ ${cooldownSeconds}s`, ko: `${cooldownSeconds}초`, zh: `${cooldownSeconds}秒` })}
          </span>
        )}
      </span>
      {Array.from(cabinReactions, ([emoji, name]) => {
        const displayName = reactionNames[emoji]?.[lang] ?? name;
        const sendLabel = pick({
          en: `Send ${displayName}`,
          vi: `Gửi ${displayName}`,
          ko: `${displayName} 보내기`,
          zh: `发送${displayName}`,
        });
        return (
        <button
          key={emoji}
          type="button"
          className="chart-reaction"
          disabled={isCoolingDown}
          onClick={() => onSendReaction(emoji)}
          aria-label={sendLabel}
          title={
            isCoolingDown
              ? pick({
                  en: `Wait ${cooldownSeconds}s before reacting again`,
                  vi: `Vui lòng chờ ${cooldownSeconds}s để gửi tiếp`,
                  ko: `${cooldownSeconds}초 후에 다시 보낼 수 있습니다`,
                  zh: `请等待 ${cooldownSeconds} 秒后再发送`,
                })
              : sendLabel
          }
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
        );
      })}
      {onSendQuickChat && (
        <>
          <button
            type="button"
            data-testid="quick-chat-toggle"
            className="chart-reaction inline-flex items-center justify-center text-[#103c4d]"
            aria-expanded={chatOpen}
            aria-haspopup="menu"
            disabled={isCoolingDown}
            onClick={() => setChatOpen((v) => !v)}
            aria-label={quickChatLabel}
            title={quickChatLabel}
          >
            <MessageSquareText size={16} aria-hidden="true" />
          </button>
          {chatOpen && (
            <div
              data-testid="quick-chat-menu"
              role="menu"
              className="absolute right-1 bottom-full mb-1.5 z-50 w-56 rounded-lg bg-[#fffaf0] border border-[#9fa694] shadow-xl p-1.5 flex flex-col gap-1"
            >
              <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#546e75]">
                {quickChatLabel}
              </div>
              {QUICK_CHAT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  role="menuitem"
                  data-testid={`quick-chat-${preset.id}`}
                  disabled={isCoolingDown}
                  onClick={() => {
                    onSendQuickChat(preset.id);
                    setChatOpen(false);
                  }}
                  className="text-left px-2.5 py-1.5 rounded text-xs font-semibold text-[#103c4d] hover:bg-[#e8eadb] disabled:opacity-40 transition-colors"
                >
                  💬 {preset[lang]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
