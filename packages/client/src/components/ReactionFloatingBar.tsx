import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquareText, SmilePlus } from 'lucide-react';
import {
  getReactionItem,
  getReactionWireKey,
  PINNED_REACTION_ITEMS,
  REACTION_CATEGORIES,
  REACTION_ITEMS,
  type ReactionCategoryId,
  type ReactionItem,
} from '@one-monopoly/shared';
import { QUICK_CHAT_PRESETS, type QuickChatPhraseId } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  onSendReaction: (emoji: string) => void;
  onSendQuickChat?: (phraseId: QuickChatPhraseId) => void;
  cooldownSeconds?: number;
}

const RECENT_STORAGE_KEY = 'one_monopoly_recent_reactions';
const MAX_RECENT_REACTIONS = 12;

function loadRecentReactionIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && Boolean(getReactionItem(id)))
      .slice(0, MAX_RECENT_REACTIONS);
  } catch {
    return [];
  }
}

function saveRecentReactionIds(ids: string[]): void {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_RECENT_REACTIONS)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

type PickerTabId = 'recent' | ReactionCategoryId;

export function ReactionFloatingBar({ onSendReaction, onSendQuickChat, cooldownSeconds = 0 }: Props) {
  const { lang, pick } = useI18n();
  const isCoolingDown = cooldownSeconds > 0;
  const [openMenu, setOpenMenu] = useState<'none' | 'picker' | 'chat'>('none');
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentReactionIds());
  const [activeTab, setActiveTab] = useState<PickerTabId>('maritime');
  const wrapRef = useRef<HTMLDivElement>(null);

  const visibleCategories = useMemo(
    () =>
      REACTION_CATEGORIES.filter((category) =>
        REACTION_ITEMS.some((item) => item.category === category.id)
      ),
    []
  );

  const recentItems = useMemo(
    () =>
      recentIds
        .map((id) => getReactionItem(id))
        .filter((item): item is ReactionItem => Boolean(item)),
    [recentIds]
  );

  const activeItems = useMemo(() => {
    if (activeTab === 'recent') {
      return recentItems.length > 0 ? recentItems : PINNED_REACTION_ITEMS;
    }
    return REACTION_ITEMS.filter((item) => item.category === activeTab);
  }, [activeTab, recentItems]);

  useEffect(() => {
    if (openMenu === 'none') return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu('none');
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const handleSendReaction = (item: ReactionItem, closeAfter = false) => {
    onSendReaction(getReactionWireKey(item));
    setRecentIds((prev) => {
      const next = [item.id, ...prev.filter((id) => id !== item.id)].slice(0, MAX_RECENT_REACTIONS);
      saveRecentReactionIds(next);
      return next;
    });
    if (closeAfter) {
      setOpenMenu('none');
    }
  };

  const reactionsLabel = pick({ en: 'Reactions', vi: 'Biểu cảm', ko: '반응', zh: '表情互动' });
  const moreReactionsLabel = pick({
    en: 'More reactions',
    vi: 'Thêm biểu cảm',
    ko: '더 많은 반응',
    zh: '更多表情',
  });
  const recentLabel = pick({ en: 'Recent', vi: 'Gần đây', ko: '최근', zh: '最近使用' });
  const quickChatLabel = pick({ en: 'Quick Chat', vi: 'Câu thoại nhanh', ko: '빠른 채팅', zh: '快捷短语' });

  const activeTabLabel =
    activeTab === 'recent'
      ? recentLabel
      : visibleCategories.find((cat) => cat.id === activeTab)?.label[lang] ?? reactionsLabel;

  const renderReactionGlyph = (item: ReactionItem, size: 'bar' | 'grid') => {
    if (item.kind === 'sticker') {
      return (
        <img
          src={item.value}
          alt=""
          aria-hidden="true"
          className={size === 'grid' ? 'w-7 h-7 object-contain' : 'w-5 h-5 object-contain'}
          draggable={false}
        />
      );
    }
    return (
      <span aria-hidden="true" className={size === 'grid' ? 'text-xl leading-none' : undefined}>
        {item.value}
      </span>
    );
  };

  return (
    <div ref={wrapRef} className="table-reactions relative" role="group" aria-label={reactionsLabel}>
      <span className="chart-reaction-label">
        {reactionsLabel}
        {isCoolingDown && (
          <span className="chart-reaction-cooldown" aria-live="polite">
            {pick({
              en: `${cooldownSeconds}s`,
              vi: `Chờ ${cooldownSeconds}s`,
              ko: `${cooldownSeconds}초`,
              zh: `${cooldownSeconds}秒`,
            })}
          </span>
        )}
      </span>

      {PINNED_REACTION_ITEMS.map((item) => {
        const displayName = item.label[lang];
        const sendLabel = pick({
          en: `Send ${displayName}`,
          vi: `Gửi ${displayName}`,
          ko: `${displayName} 보내기`,
          zh: `发送${displayName}`,
        });
        return (
          <button
            key={item.id}
            type="button"
            className="chart-reaction inline-flex items-center justify-center"
            disabled={isCoolingDown}
            onClick={() => handleSendReaction(item)}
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
            {renderReactionGlyph(item, 'bar')}
          </button>
        );
      })}

      {/* Reaction Picker Toggle */}
      <button
        type="button"
        data-testid="reaction-picker-toggle"
        className={`chart-reaction inline-flex items-center justify-center text-[#103c4d] ${
          openMenu === 'picker' ? 'bg-[#e1e3d4]' : ''
        }`}
        aria-expanded={openMenu === 'picker'}
        aria-haspopup="dialog"
        disabled={isCoolingDown}
        onClick={() => setOpenMenu((m) => (m === 'picker' ? 'none' : 'picker'))}
        aria-label={moreReactionsLabel}
        title={moreReactionsLabel}
      >
        <SmilePlus size={16} aria-hidden="true" />
      </button>

      {openMenu === 'picker' && (
        <div
          data-testid="reaction-picker-menu"
          role="dialog"
          aria-label={moreReactionsLabel}
          className="absolute right-1 bottom-full mb-1.5 z-50 w-64 rounded-lg bg-[#fffaf0] border border-[#9fa694] shadow-xl p-2 flex flex-col gap-2"
        >
          {/* Category Tabs */}
          <div className="flex items-center gap-1 border-b border-[#d8d8c8] pb-1.5" role="tablist">
            {recentItems.length > 0 && (
              <button
                type="button"
                role="tab"
                data-testid="reaction-tab-recent"
                aria-selected={activeTab === 'recent'}
                onClick={() => setActiveTab('recent')}
                title={recentLabel}
                aria-label={recentLabel}
                className={`flex-1 h-7 rounded text-sm inline-flex items-center justify-center transition-colors ${
                  activeTab === 'recent'
                    ? 'bg-[#103c4d] text-[#fffaf0]'
                    : 'text-[#103c4d] hover:bg-[#e9ecde]'
                }`}
              >
                <span aria-hidden="true">🕒</span>
              </button>
            )}
            {visibleCategories.map((category) => {
              const isSelected = activeTab === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  data-testid={`reaction-tab-${category.id}`}
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(category.id)}
                  title={category.label[lang]}
                  aria-label={category.label[lang]}
                  className={`flex-1 h-7 rounded text-sm inline-flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#103c4d] text-[#fffaf0]'
                      : 'text-[#103c4d] hover:bg-[#e9ecde]'
                  }`}
                >
                  <span aria-hidden="true">{category.icon}</span>
                </button>
              );
            })}
          </div>

          <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#546e75]">
            {activeTabLabel}
          </div>

          {/* Icon Grid */}
          <div className="grid grid-cols-4 gap-1 max-h-48 overflow-y-auto pr-0.5">
            {activeItems.map((item) => {
              const displayName = item.label[lang];
              const sendLabel = pick({
                en: `Send ${displayName}`,
                vi: `Gửi ${displayName}`,
                ko: `${displayName} 보내기`,
                zh: `发送${displayName}`,
              });
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`reaction-item-${item.id}`}
                  disabled={isCoolingDown}
                  onClick={() => handleSendReaction(item, true)}
                  aria-label={sendLabel}
                  title={displayName}
                  className="h-10 rounded-md inline-flex items-center justify-center hover:bg-[#e9ecde] active:scale-90 transition-transform"
                >
                  {renderReactionGlyph(item, 'grid')}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {onSendQuickChat && (
        <>
          <button
            type="button"
            data-testid="quick-chat-toggle"
            className={`chart-reaction inline-flex items-center justify-center text-[#103c4d] ${
              openMenu === 'chat' ? 'bg-[#e1e3d4]' : ''
            }`}
            aria-expanded={openMenu === 'chat'}
            aria-haspopup="menu"
            disabled={isCoolingDown}
            onClick={() => setOpenMenu((m) => (m === 'chat' ? 'none' : 'chat'))}
            aria-label={quickChatLabel}
            title={quickChatLabel}
          >
            <MessageSquareText size={16} aria-hidden="true" />
          </button>
          {openMenu === 'chat' && (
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
                    setOpenMenu('none');
                  }}
                  className="text-left px-2.5 py-1.5 rounded text-xs font-semibold text-[#103c4d] hover:bg-[#e9ecde] transition-colors"
                >
                  {preset[lang]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
