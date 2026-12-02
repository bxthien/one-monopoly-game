import { useEffect, useRef, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { cabinReactions, QUICK_CHAT_PRESETS, type QuickChatPhraseId } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  onSendReaction: (emoji: string) => void;
  onSendQuickChat?: (phraseId: QuickChatPhraseId) => void;
  cooldownSeconds?: number;
}

const reactionNamesEn: Record<string, string> = {
  '🚢': 'vessel',
  '📦': 'container',
  '💸': 'cash',
  '👏': 'applause',
  '🔥': 'fire',
  '🛟': 'lifebuoy',
};

export function ReactionFloatingBar({ onSendReaction, onSendQuickChat, cooldownSeconds = 0 }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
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

  return (
    <div ref={wrapRef} className="table-reactions relative" role="group" aria-label={isVi ? 'Biểu cảm' : 'Reactions'}>
      <span className="chart-reaction-label">
        {isVi ? 'Biểu cảm' : 'Reactions'}
        {isCoolingDown && (
          <span className="chart-reaction-cooldown" aria-live="polite">
            {isVi ? `Chờ ${cooldownSeconds}s` : `${cooldownSeconds}s`}
          </span>
        )}
      </span>
      {Array.from(cabinReactions, ([emoji, name]) => {
        const displayName = isVi ? name : (reactionNamesEn[emoji] ?? name);
        return (
        <button
          key={emoji}
          type="button"
          className="chart-reaction"
          disabled={isCoolingDown}
          onClick={() => onSendReaction(emoji)}
          aria-label={isVi ? `Gửi ${displayName}` : `Send ${displayName}`}
          title={
            isCoolingDown
              ? (isVi ? `Vui lòng chờ ${cooldownSeconds}s để gửi tiếp` : `Wait ${cooldownSeconds}s before reacting again`)
              : (isVi ? `Gửi ${displayName}` : `Send ${displayName}`)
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
            aria-label={isVi ? 'Mở câu thoại nhanh' : 'Open quick chat'}
            title={isVi ? 'Câu thoại nhanh hàng hải' : 'Maritime quick chat'}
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
                {isVi ? 'Câu thoại nhanh' : 'Quick Chat'}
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
                  💬 {isVi ? preset.vi : preset.en}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
