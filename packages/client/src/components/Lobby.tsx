import React, { useEffect, useId, useState } from 'react';
import {
  FREIGHT_RIVALS, FREIGHT_RIVAL_STYLES, VESSEL_TOKENS,
  type FreightRivalStyle, type GameSettings, type VesselToken,
} from '@one-monopoly/shared';
import { ArrowRight, BookOpen, Bot, Check, Compass, Copy, Eye, KeyRound, Link2, Plus, QrCode, SlidersHorizontal, UserMinus, Users, X } from 'lucide-react';
import { RoomState } from '../hooks/useSocket.js';
import { getTokenLocalized } from './TokenBadge.js';
import { useIdleMotion } from '../hooks/useIdleMotion.js';
import { TokenModel, tokenPosterUrl } from './TokenModel.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeFreightRival } from '../i18n/helpers.js';
import { ModeGuideModal } from './ModeGuideModal.js';
import { useDefaultPlayerName } from '../auth/useDefaultPlayerName.js';
import './chart-lobby.css';
import './lobby-rival-picker.css';

interface Props {
  room: RoomState | null;
  myPlayerId: string | null;
  onCreateRoom: (name: string, token: VesselToken) => void;
  onJoinRoom: (roomId: string, name: string, token: VesselToken) => void;
  onSpectateRoom?: (roomId: string, viewerName?: string) => void;
  onToggleReady: (isReady: boolean) => void;
  onStartGame: (mode: 'classic' | 'logistics', style?: FreightRivalStyle, settings?: GameSettings) => void;
  onAddBot?: () => void;
  onRemoveBot?: (botId: string) => void;
  onKickPlayer?: (playerId: string) => void;
  isSpectator?: boolean;
  isStarting?: boolean;
  onLeaveRoom: () => void;
}

const DEFAULT_CLASSIC_SETTINGS: Required<Pick<
  GameSettings,
  'turnTimeSeconds' | 'auctionOnSkip' | 'startingBalance' | 'goReward' | 'enableTakeover' | 'enableCanalTransit' | 'enableSecretMissions' | 'enableMonopolyWin'
>> = {
  turnTimeSeconds: 45,
  auctionOnSkip: false, // Bỏ qua = để cảng trống
  startingBalance: 1500,
  goReward: 200,
  enableTakeover: true,
  enableCanalTransit: true,
  enableSecretMissions: true,
  enableMonopolyWin: true,
};

const DEFAULT_LOGISTICS_SETTINGS: Required<Pick<
  GameSettings,
  'turnTimeSeconds' | 'deliveryTarget' | 'roundLimit' | 'enableTenders' | 'enableFeeder'
>> = {
  turnTimeSeconds: 45,
  deliveryTarget: 3,
  roundLimit: 8,
  enableTenders: true,
  enableFeeder: true,
};

function HostStart({ room, onStartGame, isStarting }: Pick<Props, 'onStartGame' | 'isStarting'> & { room: RoomState }) {
  const { lang, pick } = useI18n();
  const [gameMode, setGameMode] = useState<'classic' | 'logistics'>('classic');
  const [guideMode, setGuideMode] = useState<'classic' | 'logistics' | null>(null);
  const [selected, setSelected] = useState<FreightRivalStyle>('standard');
  const [classicCfg, setClassicCfg] = useState(DEFAULT_CLASSIC_SETTINGS);
  const [logisticsCfg, setLogisticsCfg] = useState(DEFAULT_LOGISTICS_SETTINGS);
  const groupId = useId();
  const solo = room.players.length === 1;

  const activeSettings: GameSettings = gameMode === 'classic' ? classicCfg : logisticsCfg;

  const applyClassicPreset = (preset: 'fast' | 'standard' | 'tycoon') => {
    if (preset === 'fast') {
      setClassicCfg({ turnTimeSeconds: 30, auctionOnSkip: false, startingBalance: 1000, goReward: 150, enableTakeover: true, enableCanalTransit: true, enableSecretMissions: true, enableMonopolyWin: true });
    } else if (preset === 'tycoon') {
      setClassicCfg({ turnTimeSeconds: 60, auctionOnSkip: true, startingBalance: 2500, goReward: 300, enableTakeover: true, enableCanalTransit: true, enableSecretMissions: true, enableMonopolyWin: true });
    } else {
      setClassicCfg(DEFAULT_CLASSIC_SETTINGS);
    }
  };

  const applyLogisticsPreset = (preset: 'fast' | 'standard' | 'long') => {
    if (preset === 'fast') {
      setLogisticsCfg({ turnTimeSeconds: 30, deliveryTarget: 2, roundLimit: 6, enableTenders: false, enableFeeder: true });
    } else if (preset === 'long') {
      setLogisticsCfg({ turnTimeSeconds: 60, deliveryTarget: 5, roundLimit: 12, enableTenders: true, enableFeeder: true });
    } else {
      setLogisticsCfg(DEFAULT_LOGISTICS_SETTINGS);
    }
  };

  const summaryText = gameMode === 'classic'
    ? `$${classicCfg.startingBalance}M · ${classicCfg.auctionOnSkip ? pick({ en: 'Auction', vi: 'Đấu giá', ko: '경매', zh: '拍卖' }) : pick({ en: 'Skip empty', vi: 'Bỏ qua trống', ko: '미소유 유지', zh: '跳过留空' })} · ${classicCfg.turnTimeSeconds ? `${classicCfg.turnTimeSeconds}s` : '∞'}`
    : `${logisticsCfg.deliveryTarget} ${pick({ en: 'trips', vi: 'chuyến', ko: '건', zh: '趟' })} / ${logisticsCfg.roundLimit} ${pick({ en: 'rds', vi: 'vòng', ko: 'R', zh: '回合' })} · ${logisticsCfg.turnTimeSeconds ? `${logisticsCfg.turnTimeSeconds}s` : '∞'}`;

  return (
    <>
      <div className="mb-3">
        <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
          {pick({ en: 'Game Mode', vi: 'Chế độ chơi', ko: '게임 모드', zh: '游戏模式' })}
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`rounded-lg border transition-all flex flex-col justify-between ${
              gameMode === 'classic'
                ? 'border-[#E1007A] bg-[#E1007A]/10 text-[#E1007A] shadow-xs'
                : 'border-slate-300 hover:bg-slate-50 text-slate-600'
            }`}
          >
            <button
              type="button"
              className="py-2 px-3 text-xs font-bold text-left w-full"
              onClick={() => setGameMode('classic')}
            >
              <span className="text-sm block">🎲 {pick({ en: 'Classic Monopoly', vi: 'Cờ Tỷ Phú Cổ Điển', ko: '클래식 모노폴리', zh: '经典大富翁' })}</span>
              <span className="text-[10px] font-normal opacity-80 block mt-0.5">
                {pick({ en: 'Port buyout, canal transit, missions', vi: 'Thâu tóm cảng, kênh đào, nhiệm vụ', ko: '항만 인수, 운하 통항, 미션', zh: '购港、运河过境、秘密任务' })}
              </span>
            </button>
            <div className="px-3 pb-2 pt-1 border-t border-current/10 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideMode('classic')}
                aria-haspopup="dialog"
                className="inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-2 opacity-85 hover:opacity-100"
              >
                <BookOpen size={12} aria-hidden="true" />
                {pick({ en: 'Guide & Rules', vi: 'Hướng dẫn & Luật chơi', ko: '가이드 및 규칙', zh: '指南与规则' })}
              </button>
            </div>
          </div>

          <div
            className={`rounded-lg border transition-all flex flex-col justify-between ${
              gameMode === 'logistics'
                ? 'border-[#E1007A] bg-[#E1007A]/10 text-[#E1007A] shadow-xs'
                : 'border-slate-300 hover:bg-slate-50 text-slate-600'
            }`}
          >
            <button
              type="button"
              className="py-2 px-3 text-xs font-bold text-left w-full"
              onClick={() => setGameMode('logistics')}
            >
              <span className="text-sm block">🚢 {pick({ en: 'Global Logistics', vi: 'Vận Tải Toàn Cầu', ko: '글로벌 물류', zh: '全球物流' })}</span>
              <span className="text-[10px] font-normal opacity-80 block mt-0.5">
                {pick({ en: 'Container cargo, feeder routes', vi: 'Vận chuyển container, tuyến gom feeder', ko: '컨테이너 화물, 피더 항로', zh: '集装箱货运、支线航线' })}
              </span>
            </button>
            <div className="px-3 pb-2 pt-1 border-t border-current/10 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideMode('logistics')}
                aria-haspopup="dialog"
                className="inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-2 opacity-85 hover:opacity-100"
              >
                <BookOpen size={12} aria-hidden="true" />
                {pick({ en: 'Guide & Rules', vi: 'Hướng dẫn & Luật chơi', ko: '가이드 및 규칙', zh: '指南与规则' })}
              </button>
            </div>
          </div>
        </div>
      </div>

      {guideMode && <ModeGuideModal mode={guideMode} onClose={() => setGuideMode(null)} />}

      {/* Collapsible Custom Rules & Settings */}
      <details className="mb-3 rounded-lg border border-slate-300/90 bg-white/80 text-xs text-slate-700">
        <summary className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer select-none font-bold text-slate-800 hover:bg-slate-50 rounded-lg">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal size={14} className="text-[#E1007A]" aria-hidden="true" />
            {pick({ en: 'Custom Game Rules', vi: 'Tùy chỉnh luật chơi', ko: '사용자 지정 규칙', zh: '自定义规则' })}
          </span>
          <span className="font-mono text-[10px] font-semibold text-slate-500 truncate">{summaryText}</span>
        </summary>

        <div className="px-3 pb-3 pt-2 border-t border-slate-200 space-y-2.5">
          {/* Quick Presets */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => gameMode === 'classic' ? applyClassicPreset('fast') : applyLogisticsPreset('fast')}
              className="py-1 px-2 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold"
            >
              ⚡ {pick({ en: 'Fast', vi: 'Nhanh', ko: '빠르게', zh: '快速' })}
            </button>
            <button
              type="button"
              onClick={() => gameMode === 'classic' ? applyClassicPreset('standard') : applyLogisticsPreset('standard')}
              className="py-1 px-2 rounded border border-[#E1007A]/40 bg-[#E1007A]/5 hover:bg-[#E1007A]/10 text-[#a30058] text-[11px] font-bold"
            >
              ⚖️ {pick({ en: 'Standard', vi: 'Chuẩn', ko: '표준', zh: '标准' })}
            </button>
            <button
              type="button"
              onClick={() => gameMode === 'classic' ? applyClassicPreset('tycoon') : applyLogisticsPreset('long')}
              className="py-1 px-2 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold"
            >
              👑 {gameMode === 'classic'
                ? pick({ en: 'Tycoon', vi: 'Đại gia', ko: '재벌', zh: '大亨' })
                : pick({ en: 'Long Haul', vi: 'Đường dài', ko: '장거리', zh: '长航线' })}
            </button>
          </div>

          {/* Turn Timer (Common) */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{pick({ en: 'Turn Timer', vi: 'Thời gian lượt', ko: '턴 제한 시간', zh: '回合计时' })}</span>
            <div className="flex gap-1">
              {[30, 45, 60, 0].map((sec) => {
                const current = gameMode === 'classic' ? classicCfg.turnTimeSeconds : logisticsCfg.turnTimeSeconds;
                const active = current === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => gameMode === 'classic'
                      ? setClassicCfg(c => ({ ...c, turnTimeSeconds: sec }))
                      : setLogisticsCfg(c => ({ ...c, turnTimeSeconds: sec }))}
                    className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${
                      active ? 'bg-[#153e43] text-white border-[#153e43]' : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {sec === 0 ? '∞' : `${sec}s`}
                  </button>
                );
              })}
            </div>
          </div>

          {gameMode === 'classic' ? (
            <>
              {/* Starting Balance */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{pick({ en: 'Starting Cash', vi: 'Vốn khởi đầu', ko: '초기 자금', zh: '初始资金' })}</span>
                <div className="flex gap-1">
                  {[1000, 1500, 2500].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setClassicCfg(c => ({ ...c, startingBalance: val }))}
                      className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${
                        classicCfg.startingBalance === val ? 'bg-[#153e43] text-white border-[#153e43]' : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      ${val}M
                    </button>
                  ))}
                </div>
              </div>

              {/* GO Reward */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{pick({ en: 'Pass GO Bonus', vi: 'Thưởng qua GO', ko: '출발지 통과 보너스', zh: '经过起点奖励' })}</span>
                <div className="flex gap-1">
                  {[150, 200, 300].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setClassicCfg(c => ({ ...c, goReward: val }))}
                      className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${
                        classicCfg.goReward === val ? 'bg-[#153e43] text-white border-[#153e43]' : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      +${val}M
                    </button>
                  ))}
                </div>
              </div>

              {/* Feature Toggles */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.auctionOnSkip}
                    onChange={(e) => setClassicCfg(c => ({ ...c, auctionOnSkip: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Auction on skip', vi: 'Đấu giá khi bỏ qua', ko: '건너뛰기 시 경매', zh: '跳过时拍卖' })}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableTakeover}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableTakeover: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Port takeover', vi: 'Thâu tóm (1.3×)', ko: '항만 인수 (1.3×)', zh: '港口收购 (1.3×)' })}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableCanalTransit}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableCanalTransit: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Canal transit', vi: 'Kênh đào ($50M)', ko: '운하 통항 ($50M)', zh: '运河过境 ($50M)' })}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableSecretMissions}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableSecretMissions: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Secret missions', vi: 'Hợp đồng bí mật', ko: '비밀 계약', zh: '秘密合同' })}</span>
                </label>
                <label className="col-span-2 flex items-center gap-1.5 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    data-testid="toggle-monopoly-win"
                    checked={classicCfg.enableMonopolyWin}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableMonopolyWin: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>
                    {pick({
                      en: 'Monopoly Win (1 full side or 3 color sets)',
                      vi: 'Thắng độc quyền (1 dãy bàn cờ hoặc 3 bộ màu)',
                      ko: '독점 승리 (보드 1면 또는 색상 3세트)',
                      zh: '垄断胜利（整边独占或 3 组同色）',
                    })}
                  </span>
                </label>
              </div>
            </>
          ) : (
            <>
              {/* Delivery Target */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{pick({ en: 'Delivery Target', vi: 'Mục tiêu giao', ko: '목표 배송 수', zh: '目标交付数' })}</span>
                <div className="flex gap-1">
                  {[2, 3, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setLogisticsCfg(c => ({ ...c, deliveryTarget: val }))}
                      className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${
                        logisticsCfg.deliveryTarget === val ? 'bg-[#153e43] text-white border-[#153e43]' : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {val} {pick({ en: 'trips', vi: 'chuyến', ko: '건', zh: '趟' })}
                    </button>
                  ))}
                </div>
              </div>

              {/* Round Limit */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{pick({ en: 'Max Rounds', vi: 'Số vòng tối đa', ko: '최대 라운드', zh: '最大回合数' })}</span>
                <div className="flex gap-1">
                  {[6, 8, 12].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setLogisticsCfg(c => ({ ...c, roundLimit: val }))}
                      className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${
                        logisticsCfg.roundLimit === val ? 'bg-[#153e43] text-white border-[#153e43]' : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {val} {pick({ en: 'rds', vi: 'vòng', ko: 'R', zh: '回合' })}
                    </button>
                  ))}
                </div>
              </div>

              {/* Logistics Toggles */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={logisticsCfg.enableTenders}
                    onChange={(e) => setLogisticsCfg(c => ({ ...c, enableTenders: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Sealed tenders', vi: 'Đấu thầu kín', ko: '비공개 입찰', zh: '密封投标' })}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={logisticsCfg.enableFeeder}
                    onChange={(e) => setLogisticsCfg(c => ({ ...c, enableFeeder: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{pick({ en: 'Feeder routes', vi: 'Tuyến gom Feeder', ko: '피더 항로', zh: '支线航线' })}</span>
                </label>
              </div>
            </>
          )}
        </div>
      </details>

      {gameMode === 'logistics' && solo && !room.isGameStarted && (
        <fieldset className="lobby-rival-picker" data-rival-picker disabled={isStarting}>
          <legend>{pick({ en: 'Select Rival Captain', vi: 'Chọn đối thủ máy', ko: 'AI 상대 선택', zh: '选择 AI 对手' })}</legend>
          <div className="lobby-rival-options">
            {FREIGHT_RIVAL_STYLES.map(style => {
              const rival = localizeFreightRival(style, lang);
              const id = `${groupId}-${style}`;
              return (
                <label key={style} className="lobby-rival-option">
                  <input
                    type="radio"
                    name={groupId}
                    value={style}
                    data-rival-option={style}
                    checked={selected === style}
                    aria-labelledby={`${id}-name`}
                    aria-describedby={`${id}-description`}
                    onChange={() => setSelected(style)}
                  />
                  <span className="lobby-rival-card">
                    <span className="lobby-rival-emoji" aria-hidden="true">{rival.emoji}</span>
                    <strong id={`${id}-name`} title={rival.name}>{rival.shortName}</strong>
                    <span className="lobby-rival-description" id={`${id}-description`}>{rival.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <button
        className="chart-lobby-primary"
        type="button"
        data-lobby-start
        disabled={!room.players.length || room.isGameStarted || isStarting}
        onClick={() => (gameMode === 'logistics' && solo) ? onStartGame('logistics', selected, activeSettings) : onStartGame(gameMode, undefined, activeSettings)}
      >
        {isStarting
          ? pick({ en: 'Starting voyage...', vi: 'Đang mở ván…', ko: '항해 시작 중...', zh: '正在开启航程...' })
          : solo
            ? (gameMode === 'classic'
                ? pick({ en: 'Start Classic (with bot)', vi: 'Bắt đầu Cổ Điển (cùng bot)', ko: '클래식 시작 (봇 대전)', zh: '开始经典模式（含机器人）' })
                : pick({ en: 'Start Logistics (with bot)', vi: 'Bắt đầu Logistics (cùng bot)', ko: '물류 시작 (봇 대전)', zh: '开始物流模式（含机器人）' }))
            : (gameMode === 'classic'
                ? pick({ en: 'Start Classic Voyage', vi: 'Bắt đầu ván Cổ Điển', ko: '클래식 항해 시작', zh: '开始经典航程' })
                : pick({ en: 'Start Logistics Voyage', vi: 'Bắt đầu ván Logistics', ko: '물류 항해 시작', zh: '开始物流航程' }))}
        <ArrowRight />
      </button>
    </>
  );
}

export const Lobby: React.FC<Props> = ({
  room, myPlayerId, onCreateRoom, onJoinRoom, onSpectateRoom, onToggleReady, onStartGame, onAddBot, onRemoveBot, onKickPlayer, isSpectator = false, isStarting = false, onLeaveRoom,
}) => {
  const { lang, t, pick } = useI18n();
  const idleMotion = useIdleMotion();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [playerName, setPlayerName] = useDefaultPlayerName('ONE 01');
  const [roomCode, setRoomCode] = useState('');
  const [selectedToken, setSelectedToken] = useState<VesselToken>('ONE_APUS');
  const [copied, setCopied] = useState<'code' | 'link' | 'watch' | false>(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    if (code) {
      setRoomCode(code.toUpperCase());
      setTab('join');
    }
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const inviteUrl = room ? `${window.location.origin}/?room=${encodeURIComponent(room.id)}` : '';
  const watchUrl = room ? `${window.location.origin}/?watch=${encodeURIComponent(room.id)}` : '';

  useEffect(() => {
    if (!showQr || !inviteUrl) return;
    let active = true;
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(inviteUrl, { width: 168, margin: 1, color: { dark: '#103c4d', light: '#fffaf0' } })
        .then((url) => { if (active) setQrDataUrl(url); })
        .catch(() => {});
    });
    return () => { active = false; };
  }, [showQr, inviteUrl]);

  const isHost = room?.hostId === myPlayerId;
  const myPlayer = room?.players.find((player) => player.id === myPlayerId);
  const creating = tab === 'create';
  const selectedTokenInfo = getTokenLocalized(selectedToken, lang);

  async function copyRoomCode() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.id);
      setManualCode('');
      setCopied('code');
    } catch {
      setManualCode(room.id);
    }
  }

  async function copyInviteLink() {
    if (!room || !inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setManualCode('');
      setCopied('link');
    } catch {
      setManualCode(inviteUrl);
    }
  }

  async function copyWatchLink() {
    if (!room || !watchUrl) return;
    try {
      await navigator.clipboard.writeText(watchUrl);
      setManualCode('');
      setCopied('watch');
    } catch {
      setManualCode(watchUrl);
    }
  }

  return (
    <div className="chart-lobby">
      <div className="chart-lobby-spread">
        <div className="chart-lobby-poster">
          <img src="/images/harbor-approach.webp" alt="" className="chart-lobby-photo" />
          <div className="chart-lobby-poster-grid" aria-hidden="true" />
          <div className="chart-lobby-poster-title">
            <p>{t('lobby.subtitle')}</p>
            <h1>ONE <em>Monopoly</em></h1>
          </div>
          <Compass aria-hidden="true" className="chart-lobby-compass" strokeWidth={0.8} />
        </div>

        <section className="chart-lobby-panel" aria-labelledby="lobby-panel-title">
          <h2 id="lobby-panel-title">{room ? t('lobby.roomTitle') : pick({ en: 'Game Lobby', vi: 'Phòng chơi', ko: '게임 로비', zh: '游戏大厅' })}</h2>

          {room ? (
            <>
              <div className="chart-room-invite">
                <div><span className="chart-field-label">{t('lobby.roomCode')}</span><strong>{room.id}</strong></div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" className="chart-link-button" onClick={copyRoomCode}>
                    {copied === 'code' ? <Check size={14} /> : <Copy size={14} />}
                    {copied === 'code' ? t('lobby.copied') : t('lobby.copyCode')}
                  </button>
                  <button
                    type="button"
                    data-testid="copy-invite-link-btn"
                    className="chart-link-button"
                    onClick={copyInviteLink}
                    title={pick({ en: 'Copy direct invite URL', vi: 'Sao chép đường dẫn mời vào phòng', ko: '초대 링크 복사', zh: '复制房间邀请链接' })}
                  >
                    {copied === 'link' ? <Check size={14} /> : <Link2 size={14} />}
                    {copied === 'link'
                      ? pick({ en: 'Link copied', vi: 'Đã chép link', ko: '링크 복사됨', zh: '已复制链接' })
                      : pick({ en: 'Invite link', vi: 'Link mời', ko: '초대 링크', zh: '邀请链接' })}
                  </button>
                  <button
                    type="button"
                    data-testid="copy-watch-link-btn"
                    className="chart-link-button"
                    onClick={copyWatchLink}
                    title={pick({ en: 'Copy live spectator link', vi: 'Sao chép link xem trực tiếp (khán giả)', ko: '관전 링크 복사', zh: '复制观战直播链接' })}
                  >
                    {copied === 'watch' ? <Check size={14} /> : <Eye size={14} />}
                    {copied === 'watch'
                      ? pick({ en: 'Watch link copied', vi: 'Đã chép link xem', ko: '관전 링크 복사됨', zh: '已复制观战链接' })
                      : pick({ en: 'Watch link', vi: 'Link xem', ko: '관전 링크', zh: '观战链接' })}
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-qr-btn"
                    aria-pressed={showQr}
                    className="chart-link-button"
                    onClick={() => setShowQr((v) => !v)}
                    title={pick({ en: 'Show invite QR code', vi: 'Hiện mã QR mời bạn bằng điện thoại', ko: '초대 QR 코드 표시', zh: '显示邀请二维码' })}
                  >
                    <QrCode size={14} />
                    QR
                  </button>
                </div>
              </div>
              {showQr && qrDataUrl && (
                <div
                  data-testid="lobby-qr-panel"
                  className="flex flex-col items-center gap-1.5 p-2.5 my-2 rounded-lg bg-[#fffaf0] border border-[#b7bcb0] text-center"
                >
                  <img src={qrDataUrl} alt={`QR ${room.id}`} width={144} height={144} className="rounded" />
                  <span className="text-[11px] font-semibold text-[#234f54]">
                    {pick({
                      en: `Scan to join room ${room.id}`,
                      vi: `Quét mã để vào nhanh phòng ${room.id}`,
                      ko: `스캔하여 방 ${room.id}에 참가`,
                      zh: `扫码快速加入房间 ${room.id}`,
                    })}
                  </span>
                </div>
              )}
              <div className="chart-crew-heading">
                <Users size={17} />
                <h3>{t('lobby.vesselsInRoom')}</h3>
                <span>{room.players.length}/4</span>
                {(room.spectatorCount ?? 0) > 0 && (
                  <span
                    data-testid="lobby-spectator-count"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-900 border border-sky-300"
                    title={pick({ en: 'Live spectators', vi: 'Khán giả đang xem', ko: '관전자 수', zh: '在线观众' })}
                  >
                    <Eye size={12} aria-hidden="true" />
                    {room.spectatorCount}
                  </span>
                )}
                {isHost && onAddBot && room.players.length < 4 && (
                  <button
                    type="button"
                    data-testid="lobby-add-bot-btn"
                    onClick={onAddBot}
                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-[#103c4d] text-white hover:bg-[#195369] transition-colors"
                  >
                    <Bot size={13} aria-hidden="true" />
                    {pick({ en: '+ Add Bot', vi: '+ Thêm Bot', ko: '+ 봇 추가', zh: '+ 添加机器人' })}
                  </button>
                )}
              </div>
              <ul className="chart-crew">
                {room.players.map((player) => {
                  const tokenInfo = getTokenLocalized(player.token, lang);
                  const playerNameLabel = localizeBotName(player.name, lang);
                  return (
                    <li key={player.id}>
                      <img className="chart-crew-token" src={tokenPosterUrl(player.token)} alt="" />
                      <div className="chart-crew-name">
                        <strong>
                          {playerNameLabel}
                          {player.id === myPlayerId && pick({ en: ' (you)', vi: ' (bạn)', ko: ' (나)', zh: '（你）' })}
                        </strong>
                        <small>{tokenInfo.label}</small>
                      </div>
                      <span className="chart-crew-status">
                        {player.id === room.hostId
                          ? pick({ en: 'Host', vi: 'Chủ phòng', ko: '방장', zh: '房主' })
                          : player.isBot
                          ? 'AI Bot'
                          : !player.isOnline
                          ? pick({ en: 'Offline', vi: 'Ngoại tuyến', ko: '오프라인', zh: '离线' })
                          : player.isReady
                          ? t('lobby.ready')
                          : t('lobby.notReady')}
                      </span>
                      {isHost && player.isBot && onRemoveBot && (
                        <button
                          type="button"
                          data-testid="lobby-remove-bot-btn"
                          onClick={() => onRemoveBot(player.id)}
                          aria-label={pick({ en: `Remove ${playerNameLabel}`, vi: `Xóa ${playerNameLabel}`, ko: `${playerNameLabel} 제거`, zh: `移除 ${playerNameLabel}` })}
                          title={pick({ en: 'Remove Bot', vi: 'Xóa Bot', ko: '봇 제거', zh: '移除机器人' })}
                          className="ml-1 p-1 rounded text-rose-700 hover:bg-rose-100 transition-colors"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                      {isHost && !player.isBot && player.id !== room.hostId && onKickPlayer && (
                        <button
                          type="button"
                          data-testid="lobby-kick-player-btn"
                          onClick={() => onKickPlayer(player.id)}
                          aria-label={pick({
                            en: `Kick ${playerNameLabel}`,
                            vi: `Mời ${playerNameLabel} ra khỏi phòng`,
                            ko: `${playerNameLabel} 내보내기`,
                            zh: `移出 ${playerNameLabel}`,
                          })}
                          title={pick({
                            en: 'Kick player',
                            vi: 'Kick khỏi phòng',
                            ko: '강퇴',
                            zh: '移出房间',
                          })}
                          className="ml-1 p-1 rounded text-rose-700 hover:bg-rose-100 transition-colors"
                        >
                          <UserMinus size={14} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {isSpectator ? (
                <div
                  data-testid="lobby-spectator-standby"
                  className="rounded-lg border border-sky-300 bg-sky-50/90 px-3.5 py-3 text-xs text-sky-950 flex flex-col gap-1"
                >
                  <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-sky-800">
                    <span className="inline-block w-2 h-2 rounded-full bg-rose-600 animate-pulse" aria-hidden="true" />
                    {pick({
                      en: 'Live Spectator Standby',
                      vi: 'Chế độ khán giả trực tiếp',
                      ko: '실시간 관전 대기 중',
                      zh: '实时观战待机中',
                    })}
                  </div>
                  <p className="text-sky-900/90">
                    {pick({
                      en: 'Waiting for the host to start the match. You will enter the live broadcast automatically.',
                      vi: 'Đang chờ chủ phòng bắt đầu trận đấu. Bạn sẽ tự động vào xem trực tiếp ngay khi ván bắt đầu.',
                      ko: '방장이 게임을 시작하면 자동으로 실시간 관전 화면으로 전환됩니다.',
                      zh: '正在等待房主开始对局，开局后将自动进入实时观战画面。',
                    })}
                  </p>
                </div>
              ) : isHost ? (
                <HostStart
                  key={`${room.id}/${room.players.length === 1 ? 'solo' : 'crew'}`}
                  room={room}
                  onStartGame={onStartGame}
                  isStarting={isStarting}
                />
              ) : (
                <button className="chart-lobby-primary" type="button" onClick={() => onToggleReady(!myPlayer?.isReady)}>
                  {myPlayer?.isReady ? t('lobby.unreadyButton') : t('lobby.readyButton')}<Check />
                </button>
              )}
              <button type="button" className="chart-lobby-leave" onClick={onLeaveRoom}>{t('lobby.leaveButton')}</button>
            </>
          ) : (
            <>
              <div className="chart-lobby-modes" role="group" aria-label={pick({ en: 'Select mode', vi: 'Chọn chế độ', ko: '모드 선택', zh: '选择模式' })}>
                <button type="button" aria-pressed={creating} onClick={() => setTab('create')}>
                  <Plus />{t('lobby.createNew')}
                </button>
                <button type="button" aria-pressed={!creating} onClick={() => setTab('join')}>
                  <KeyRound />{t('lobby.joinByCode')}
                </button>
              </div>
              {creating && (
                <p className="lobby-solo-hint">
                  {pick({
                    en: 'Play with bots or invite friends via room code.',
                    vi: 'Đấu với máy hoặc mời bạn bè bằng mã phòng.',
                    ko: 'AI 봇과 대전하거나 방 코드로 친구를 초대하세요.',
                    zh: '可与 AI 机器人对战，或通过房间号邀请好友。',
                  })}
                </p>
              )}

              <form onSubmit={(event) => {
                event.preventDefault();
                if (creating) onCreateRoom(playerName, selectedToken);
                else onJoinRoom(roomCode, playerName, selectedToken);
              }}>
                <label className="chart-lobby-field">
                  <span>{t('lobby.captainName')}</span>
                  <input
                    value={playerName}
                    onChange={(event) => setPlayerName(event.target.value.slice(0, 7))}
                    placeholder={t('lobby.captainPlaceholder')}
                    maxLength={7}
                    required
                  />
                </label>
                {!creating && (
                  <label className="chart-lobby-field">
                    <span>{t('lobby.roomCode')}</span>
                    <input
                      value={roomCode}
                      onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                      placeholder={t('lobby.roomCodePlaceholder')}
                      maxLength={10}
                      autoCapitalize="characters"
                      required
                    />
                  </label>
                )}
                <fieldset className="chart-token-field">
                  <legend>{t('lobby.selectToken')}</legend>
                  <figure className="chart-token-preview">
                    <div className="chart-token-stage">
                      <TokenModel token={selectedToken} interactive idle={idleMotion} />
                    </div>
                    <figcaption>
                      <strong>{selectedTokenInfo.label}</strong>
                      <span>{selectedTokenInfo.desc}</span>
                      <small className="chart-token-rotate-hint" aria-hidden="true">{t('lobby.rotateHint')}</small>
                    </figcaption>
                  </figure>
                  <div className="chart-token-grid">
                    {VESSEL_TOKENS.map((token) => {
                      const tokenInfo = getTokenLocalized(token, lang);
                      return (
                        <label key={token} className="chart-token-option">
                          <input
                            type="radio"
                            name="vessel"
                            aria-label={tokenInfo.label}
                            value={token}
                            checked={selectedToken === token}
                            onChange={() => setSelectedToken(token)}
                          />
                          <span className="chart-token-card">
                            <img className="chart-token-thumbnail" src={tokenPosterUrl(token)} alt="" draggable={false} />
                            <span>{tokenInfo.shortName}</span>
                            {selectedToken === token && <Check className="chart-token-check" aria-hidden="true" />}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <button
                  className="chart-lobby-primary"
                  type="submit"
                  disabled={!playerName.trim() || (!creating && !roomCode.trim())}
                >
                  {creating ? t('lobby.createButton') : t('lobby.joinButton')}<ArrowRight />
                </button>
                {!creating && onSpectateRoom && (
                  <button
                    type="button"
                    data-testid="lobby-spectate-btn"
                    disabled={!roomCode.trim()}
                    onClick={() => onSpectateRoom(roomCode, playerName)}
                    className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-[#103c4d] bg-[#faf8ee] text-[#103c4d] font-bold text-sm hover:bg-[#e9ecde] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    <Eye size={16} aria-hidden="true" />
                    {pick({
                      en: 'Watch Live (Spectate)',
                      vi: 'Xem trực tiếp (Khán giả)',
                      ko: '실시간 관전하기',
                      zh: '实时观战',
                    })}
                  </button>
                )}
              </form>
            </>
          )}
          {manualCode && (
            <label className="chart-lobby-field chart-manual-link">
              <span>{pick({ en: 'Copy this room code', vi: 'Sao chép mã phòng này', ko: '이 방 코드를 복사하세요', zh: '请复制此房间号' })}</span>
              <input readOnly value={manualCode} onFocus={(event) => event.target.select()} />
            </label>
          )}
        </section>
      </div>
    </div>
  );
};
