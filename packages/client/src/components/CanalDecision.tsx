import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Compass, FastForward, Navigation, Anchor, ChevronDown, ChevronRight } from 'lucide-react';
import {
  BOARD_TILES,
  CANAL_TRANSIT_FEE,
  SERVICE_LINES,
  type GameAction,
  type GameState,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';

interface Props {
  gameState: GameState;
  isMyTurn: boolean;
  onAction: (action: GameAction) => void;
  onHighlightTile?: (tileId: number | null) => void;
}

interface DestOption {
  id: number;
  name: string;
  code: string;
  group: 'owned' | 'service';
}

export const CanalDecision: React.FC<Props> = ({
  gameState,
  isMyTurn,
  onAction,
  onHighlightTile,
}) => {
  const { lang, t, pick } = useI18n();
  const titleId = useId();
  const captain = gameState.players[gameState.activePlayerIndex];
  const captainName = localizeBotName(captain.name, lang);
  const canAfford = captain.balance >= CANAL_TRANSIT_FEE;

  const { ownedDestinations, serviceDestinations, allDestinations } = useMemo(() => {
    const owned: DestOption[] = [];
    const services: DestOption[] = [];

    for (const [idStr, prop] of Object.entries(gameState.properties)) {
      const id = Number(idStr);
      if (prop.ownerId === captain.id && id !== captain.position) {
        const tile = BOARD_TILES[id];
        if (tile) {
          owned.push({
            id,
            code: tile.code,
            name: localizeTileName(id, lang),
            group: 'owned',
          });
        }
      }
    }
    owned.sort((a, b) => a.id - b.id);

    for (const slId of SERVICE_LINES) {
      if (slId === captain.position) continue;
      const tile = BOARD_TILES[slId];
      if (tile && !owned.some((o) => o.id === slId)) {
        services.push({
          id: slId,
          code: tile.code,
          name: localizeTileName(slId, lang),
          group: 'service',
        });
      }
    }

    return {
      ownedDestinations: owned,
      serviceDestinations: services,
      allDestinations: [...owned, ...services],
    };
  }, [gameState.properties, captain.id, captain.position, lang]);

  const defaultTargetId = allDestinations[0]?.id ?? 4;
  const [selectedTargetId, setSelectedTargetId] = useState<number>(defaultTargetId);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption =
    allDestinations.find((d) => d.id === selectedTargetId) ?? allDestinations[0];

  useEffect(() => {
    if (!isMyTurn) return;
    onHighlightTile?.(selectedTargetId);
    return () => onHighlightTile?.(null);
  }, [isMyTurn, selectedTargetId, onHighlightTile]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleSelectDestination = (id: number) => {
    setSelectedTargetId(id);
    setMenuOpen(false);
    onHighlightTile?.(id);
  };

  const renderGroup = (title: string, items: DestOption[], badgeClass: string) => (
    <div className="p-1">
      <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#557078]">
        {title}
      </div>
      {items.map((item) => {
        const active = item.id === selectedOption?.id;
        return (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={active}
            onMouseEnter={() => onHighlightTile?.(item.id)}
            onMouseLeave={() => onHighlightTile?.(selectedTargetId)}
            onClick={() => handleSelectDestination(item.id)}
            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
              active
                ? 'bg-[#103c4d] text-white'
                : 'hover:bg-[#f0f2e9] text-[#103c4d]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold shrink-0 ${
                  active ? 'bg-[#e1007a] text-white' : badgeClass
                }`}
              >
                #{item.id + 1}
              </span>
              <span className="text-xs font-bold truncate">{item.name}</span>
            </span>
            <span
              className={`text-[10px] font-mono shrink-0 ${
                active ? 'text-[#bae6fd]' : 'text-[#557078]'
              }`}
            >
              {item.code}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <section className="chart-action-panel chart-canal-decision" aria-labelledby={titleId}>
      <h3 id={titleId} className="chart-action-title">
        <Compass size={20} aria-hidden="true" /> {t('canal.title')}
      </h3>
      <p className="chart-action-copy text-xs text-slate-600 mb-2">{t('canal.prompt')}</p>

      {isMyTurn ? (
        <div className="flex flex-col gap-2.5">
          {/* Option 1: Fast Transit with Custom Nautical Dropdown */}
          <div className="rounded-xl border border-[#b5bda9] bg-gradient-to-b from-[#faf8ef] to-[#f1efe2] p-2.5 flex flex-col gap-2 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-md bg-[#103c4d] text-white inline-flex items-center justify-center shrink-0">
                  <Navigation size={14} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <strong className="block text-xs font-extrabold text-[#103c4d] truncate">
                    {t('canal.transitTitle')}
                  </strong>
                  <small className="block text-[10.5px] text-[#4d6972]">
                    {t('canal.transitDesc', { fee: CANAL_TRANSIT_FEE })}
                  </small>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#e1007a]/10 text-[#be165e] border border-[#e1007a]/30 shrink-0">
                ${CANAL_TRANSIT_FEE}M
              </span>
            </div>

            <div ref={dropdownRef} className="relative flex flex-col gap-1">
              <span className="text-[11px] font-bold text-[#385862]">
                {t('canal.selectDestination')}
              </span>
              {selectedOption && (
                <button
                  type="button"
                  data-testid="canal-dest-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white border-2 border-[#103c4d]/25 hover:border-[#e1007a] focus-visible:border-[#e1007a] transition-colors text-left shadow-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-extrabold text-white shrink-0 ${
                        selectedOption.group === 'owned' ? 'bg-[#e1007a]' : 'bg-[#0284c7]'
                      }`}
                    >
                      #{selectedOption.id + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#103c4d] truncate">
                        {selectedOption.name}
                      </div>
                      <div className="text-[10px] font-semibold text-[#557078] flex items-center gap-1">
                        <span className="font-mono">{selectedOption.code}</span>
                        <span>·</span>
                        <span
                          className={
                            selectedOption.group === 'owned' ? 'text-[#be165e]' : 'text-[#0369a1]'
                          }
                        >
                          {selectedOption.group === 'owned'
                            ? pick({ en: '⚓ Owned port', vi: '⚓ Cảng của bạn', ko: '⚓ 내 항만', zh: '⚓ 我的港口' })
                            : pick({ en: '🚢 Service line', vi: '🚢 Tuyến dịch vụ', ko: '🚢 서비스 노선', zh: '🚢 服务航线' })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`text-[#103c4d] shrink-0 transition-transform duration-150 ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              )}

              {menuOpen && (
                <div
                  role="listbox"
                  data-testid="canal-dest-menu"
                  className="absolute left-0 right-0 top-full mt-1 z-50 rounded-lg bg-white border border-[#b5bda9] shadow-xl max-h-52 overflow-y-auto divide-y divide-[#ecece2]"
                >
                  {ownedDestinations.length > 0 &&
                    renderGroup(
                      pick({
                        en: `⚓ Your Owned Ports (${ownedDestinations.length})`,
                        vi: `⚓ Cảng bạn đã mua (${ownedDestinations.length})`,
                        ko: `⚓ 내 보유 항만 (${ownedDestinations.length})`,
                        zh: `⚓ 已购港口 (${ownedDestinations.length})`,
                      }),
                      ownedDestinations,
                      'bg-[#fce7f3] text-[#be165e]'
                    )}
                  {serviceDestinations.length > 0 &&
                    renderGroup(
                      pick({
                        en: '🚢 Service Lines',
                        vi: '🚢 Tuyến dịch vụ (Service Lines)',
                        ko: '🚢 서비스 노선',
                        zh: '🚢 服务航线',
                      }),
                      serviceDestinations,
                      'bg-[#e0f2fe] text-[#0369a1]'
                    )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!canAfford || !selectedOption}
              onClick={() => {
                setMenuOpen(false);
                onHighlightTile?.(null);
                onAction({
                  type: 'RESOLVE_CANAL_TRANSIT',
                  choice: 'TRANSIT',
                  targetTileId: selectedTargetId,
                });
              }}
              className="chart-button chart-button-primary w-full justify-between"
            >
              <span>
                {selectedOption
                  ? pick({
                      en: `TRANSIT TO #${selectedOption.id + 1} ${selectedOption.code} ($${CANAL_TRANSIT_FEE}M)`,
                      vi: `KHỞI HÀNH TỚI #${selectedOption.id + 1} ${selectedOption.code} ($${CANAL_TRANSIT_FEE}M)`,
                      ko: `#${selectedOption.id + 1} ${selectedOption.code}(으)로 이동 ($${CANAL_TRANSIT_FEE}M)`,
                      zh: `前往 #${selectedOption.id + 1} ${selectedOption.code} ($${CANAL_TRANSIT_FEE}M)`,
                    })
                  : t('canal.transitButton', { fee: CANAL_TRANSIT_FEE })}
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Option 2: Full Ahead Roll Again */}
          <button
            type="button"
            disabled={!canAfford}
            onClick={() => {
              onHighlightTile?.(null);
              onAction({ type: 'RESOLVE_CANAL_TRANSIT', choice: 'ROLL_AGAIN' });
            }}
            className="chart-button chart-storm-choice"
          >
            <FastForward size={18} className="text-amber-600 shrink-0" aria-hidden="true" />
            <span className="text-left">
              <strong>{t('canal.rollAgainButton', { fee: CANAL_TRANSIT_FEE })}</strong>
              <small>{t('canal.rollAgainDesc', { fee: CANAL_TRANSIT_FEE })}</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>

          {/* Option 3: Skip */}
          <button
            type="button"
            onClick={() => {
              onHighlightTile?.(null);
              onAction({ type: 'RESOLVE_CANAL_TRANSIT', choice: 'SKIP' });
            }}
            className="chart-button chart-storm-choice"
          >
            <Anchor size={18} className="text-slate-500 shrink-0" aria-hidden="true" />
            <span className="text-left">
              <strong>{t('canal.skipButton')}</strong>
              <small>{t('canal.skipDesc')}</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="chart-action-copy" role="status">
          <strong>{captainName}</strong> {t('canal.waitingOther')}
        </p>
      )}
    </section>
  );
};
