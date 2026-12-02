import React, { useEffect, useId, useState } from 'react';
import {
  FREIGHT_RIVALS, FREIGHT_RIVAL_STYLES, VESSEL_TOKENS,
  type FreightRivalStyle, type GameSettings, type VesselToken,
} from '@one-monopoly/shared';
import { ArrowRight, BookOpen, Bot, Check, Compass, Copy, KeyRound, Link2, Plus, QrCode, SlidersHorizontal, Users, X } from 'lucide-react';
import { RoomState } from '../hooks/useSocket.js';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { useIdleMotion } from '../hooks/useIdleMotion.js';
import { TokenModel, tokenPosterUrl } from './TokenModel.js';
import { useI18n } from '../i18n/I18nContext.js';
import { ModeGuideModal } from './ModeGuideModal.js';
import './chart-lobby.css';
import './lobby-rival-picker.css';

interface Props {
  room: RoomState | null;
  myPlayerId: string | null;
  onCreateRoom: (name: string, token: VesselToken) => void;
  onJoinRoom: (roomId: string, name: string, token: VesselToken) => void;
  onToggleReady: (isReady: boolean) => void;
  onStartGame: (mode: 'classic' | 'logistics', style?: FreightRivalStyle, settings?: GameSettings) => void;
  onAddBot?: () => void;
  onRemoveBot?: (botId: string) => void;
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
  const { lang } = useI18n();
  const isVi = lang === 'vi';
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
    ? `$${classicCfg.startingBalance}M · ${classicCfg.auctionOnSkip ? (isVi ? 'Đấu giá' : 'Auction') : (isVi ? 'Bỏ qua trống' : 'Skip empty')} · ${classicCfg.turnTimeSeconds ? `${classicCfg.turnTimeSeconds}s` : '∞'}`
    : `${logisticsCfg.deliveryTarget} ${isVi ? 'chuyến' : 'trips'} / ${logisticsCfg.roundLimit} ${isVi ? 'vòng' : 'rds'} · ${logisticsCfg.turnTimeSeconds ? `${logisticsCfg.turnTimeSeconds}s` : '∞'}`;

  return (
    <>
      <div className="mb-3">
        <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
          {lang === 'vi' ? 'Chế độ chơi' : 'Game Mode'}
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
              <span className="text-sm block">🎲 {lang === 'vi' ? 'Cờ Tỷ Phú Cổ Điển' : 'Classic Monopoly'}</span>
              <span className="text-[10px] font-normal opacity-80 block mt-0.5">
                {lang === 'vi' ? 'Thâu tóm cảng, kênh đào, nhiệm vụ' : 'Port buyout, canal transit, missions'}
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
                {lang === 'vi' ? 'Hướng dẫn & Luật chơi' : 'Guide & Rules'}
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
              <span className="text-sm block">🚢 {lang === 'vi' ? 'Vận Tải Toàn Cầu' : 'Global Logistics'}</span>
              <span className="text-[10px] font-normal opacity-80 block mt-0.5">
                {lang === 'vi' ? 'Vận chuyển container, tuyến gom feeder' : 'Container cargo, feeder routes'}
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
                {lang === 'vi' ? 'Hướng dẫn & Luật chơi' : 'Guide & Rules'}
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
            {isVi ? 'Tùy chỉnh luật chơi' : 'Custom Game Rules'}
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
              ⚡ {isVi ? 'Nhanh' : 'Fast'}
            </button>
            <button
              type="button"
              onClick={() => gameMode === 'classic' ? applyClassicPreset('standard') : applyLogisticsPreset('standard')}
              className="py-1 px-2 rounded border border-[#E1007A]/40 bg-[#E1007A]/5 hover:bg-[#E1007A]/10 text-[#a30058] text-[11px] font-bold"
            >
              ⚖️ {isVi ? 'Chuẩn' : 'Standard'}
            </button>
            <button
              type="button"
              onClick={() => gameMode === 'classic' ? applyClassicPreset('tycoon') : applyLogisticsPreset('long')}
              className="py-1 px-2 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold"
            >
              👑 {gameMode === 'classic' ? (isVi ? 'Đại gia' : 'Tycoon') : (isVi ? 'Đường dài' : 'Long Haul')}
            </button>
          </div>

          {/* Turn Timer (Common) */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{isVi ? 'Thời gian lượt' : 'Turn Timer'}</span>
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
                <span className="font-semibold">{isVi ? 'Vốn khởi đầu' : 'Starting Cash'}</span>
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
                <span className="font-semibold">{isVi ? 'Thưởng qua GO' : 'Pass GO Bonus'}</span>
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
                  <span>{isVi ? 'Đấu giá khi bỏ qua' : 'Auction on skip'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableTakeover}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableTakeover: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{isVi ? 'Thâu tóm (1.3×)' : 'Port takeover'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableCanalTransit}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableCanalTransit: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{isVi ? 'Kênh đào ($50M)' : 'Canal transit'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={classicCfg.enableSecretMissions}
                    onChange={(e) => setClassicCfg(c => ({ ...c, enableSecretMissions: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{isVi ? 'Hợp đồng bí mật' : 'Secret missions'}</span>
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
                    {isVi
                      ? 'Thắng độc quyền (1 dãy bàn cờ hoặc 3 bộ màu)'
                      : 'Monopoly Win (1 full side or 3 color sets)'}
                  </span>
                </label>
              </div>
            </>
          ) : (
            <>
              {/* Delivery Target */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{isVi ? 'Mục tiêu giao' : 'Delivery Target'}</span>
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
                      {val} {isVi ? 'chuyến' : 'trips'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Round Limit */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{isVi ? 'Số vòng tối đa' : 'Max Rounds'}</span>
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
                      {val} {isVi ? 'vòng' : 'rds'}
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
                  <span>{isVi ? 'Đấu thầu kín' : 'Sealed tenders'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={logisticsCfg.enableFeeder}
                    onChange={(e) => setLogisticsCfg(c => ({ ...c, enableFeeder: e.target.checked }))}
                    className="accent-[#E1007A]"
                  />
                  <span>{isVi ? 'Tuyến gom Feeder' : 'Feeder routes'}</span>
                </label>
              </div>
            </>
          )}
        </div>
      </details>

      {gameMode === 'logistics' && solo && !room.isGameStarted && (
        <fieldset className="lobby-rival-picker" data-rival-picker disabled={isStarting}>
          <legend>{lang === 'vi' ? 'Chọn đối thủ máy' : 'Select Rival Captain'}</legend>
          <div className="lobby-rival-options">
            {FREIGHT_RIVAL_STYLES.map(style => {
              const rival = FREIGHT_RIVALS[style];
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
          ? (lang === 'vi' ? 'Đang mở ván…' : 'Starting voyage...')
          : solo
          ? (lang === 'vi' ? `Bắt đầu ${gameMode === 'classic' ? 'Cổ Điển' : 'Logistics'} (cùng bot)` : `Start ${gameMode === 'classic' ? 'Classic' : 'Logistics'} (with bot)`)
          : (lang === 'vi' ? `Bắt đầu ván ${gameMode === 'classic' ? 'Cổ Điển' : 'Logistics'}` : `Start ${gameMode === 'classic' ? 'Classic' : 'Logistics'} Voyage`)}
        <ArrowRight />
      </button>
    </>
  );
}

export const Lobby: React.FC<Props> = ({
  room, myPlayerId, onCreateRoom, onJoinRoom, onToggleReady, onStartGame, onAddBot, onRemoveBot, isStarting = false, onLeaveRoom,
}) => {
  const { lang, t } = useI18n();
  const idleMotion = useIdleMotion();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [playerName, setPlayerName] = useState('ONE 01');
  const [roomCode, setRoomCode] = useState('');
  const [selectedToken, setSelectedToken] = useState<VesselToken>('ONE_APUS');
  const [copied, setCopied] = useState<'code' | 'link' | false>(false);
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
  const selectedConfig = TOKEN_CONFIG[selectedToken];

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
          <h2 id="lobby-panel-title">{room ? t('lobby.roomTitle') : (lang === 'vi' ? 'Phòng chơi' : 'Game Lobby')}</h2>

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
                    title={lang === 'vi' ? 'Sao chép đường dẫn mời vào phòng' : 'Copy direct invite URL'}
                  >
                    {copied === 'link' ? <Check size={14} /> : <Link2 size={14} />}
                    {copied === 'link' ? (lang === 'vi' ? 'Đã chép link' : 'Link copied') : (lang === 'vi' ? 'Link mời' : 'Invite link')}
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-qr-btn"
                    aria-pressed={showQr}
                    className="chart-link-button"
                    onClick={() => setShowQr((v) => !v)}
                    title={lang === 'vi' ? 'Hiện mã QR mời bạn bằng điện thoại' : 'Show invite QR code'}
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
                    {lang === 'vi' ? `Quét mã để vào nhanh phòng ${room.id}` : `Scan to join room ${room.id}`}
                  </span>
                </div>
              )}
              <div className="chart-crew-heading">
                <Users size={17} />
                <h3>{t('lobby.vesselsInRoom')}</h3>
                <span>{room.players.length}/4</span>
                {isHost && onAddBot && room.players.length < 4 && (
                  <button
                    type="button"
                    data-testid="lobby-add-bot-btn"
                    onClick={onAddBot}
                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-[#103c4d] text-white hover:bg-[#195369] transition-colors"
                  >
                    <Bot size={13} aria-hidden="true" />
                    {lang === 'vi' ? '+ Thêm Bot' : '+ Add Bot'}
                  </button>
                )}
              </div>
              <ul className="chart-crew">
                {room.players.map((player) => {
                  const cfg = TOKEN_CONFIG[player.token];
                  const label = lang === 'vi' ? cfg.labelVi : cfg.label;
                  return (
                    <li key={player.id}>
                      <img className="chart-crew-token" src={tokenPosterUrl(player.token)} alt="" />
                      <div className="chart-crew-name">
                        <strong>
                          {player.name}
                          {player.id === myPlayerId && (lang === 'vi' ? ' (bạn)' : ' (you)')}
                        </strong>
                        <small>{label}</small>
                      </div>
                      <span className="chart-crew-status">
                        {player.id === room.hostId
                          ? (lang === 'vi' ? 'Chủ phòng' : 'Host')
                          : player.isBot
                          ? 'AI Bot'
                          : player.isReady
                          ? t('lobby.ready')
                          : t('lobby.notReady')}
                      </span>
                      {isHost && player.isBot && onRemoveBot && (
                        <button
                          type="button"
                          data-testid="lobby-remove-bot-btn"
                          onClick={() => onRemoveBot(player.id)}
                          aria-label={lang === 'vi' ? `Xóa ${player.name}` : `Remove ${player.name}`}
                          title={lang === 'vi' ? 'Xóa Bot' : 'Remove Bot'}
                          className="ml-1 p-1 rounded text-rose-700 hover:bg-rose-100 transition-colors"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {isHost ? (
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
              <div className="chart-lobby-modes" role="group" aria-label="Select mode">
                <button type="button" aria-pressed={creating} onClick={() => setTab('create')}>
                  <Plus />{t('lobby.createNew')}
                </button>
                <button type="button" aria-pressed={!creating} onClick={() => setTab('join')}>
                  <KeyRound />{t('lobby.joinByCode')}
                </button>
              </div>
              {creating && (
                <p className="lobby-solo-hint">
                  {lang === 'vi' ? 'Đấu với máy hoặc mời bạn bè bằng mã phòng.' : 'Play with bots or invite friends via room code.'}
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
                      <strong>{lang === 'vi' ? selectedConfig.labelVi : selectedConfig.label}</strong>
                      <span>{lang === 'vi' ? selectedConfig.descVi : selectedConfig.desc}</span>
                      <small className="chart-token-rotate-hint" aria-hidden="true">{t('lobby.rotateHint')}</small>
                    </figcaption>
                  </figure>
                  <div className="chart-token-grid">
                    {VESSEL_TOKENS.map((token) => {
                      const cfg = TOKEN_CONFIG[token];
                      const label = lang === 'vi' ? cfg.labelVi : cfg.label;
                      const shortName = lang === 'vi' ? cfg.shortNameVi : cfg.shortName;
                      return (
                        <label key={token} className="chart-token-option">
                          <input
                            type="radio"
                            name="vessel"
                            aria-label={label}
                            value={token}
                            checked={selectedToken === token}
                            onChange={() => setSelectedToken(token)}
                          />
                          <span className="chart-token-card">
                            <img className="chart-token-thumbnail" src={tokenPosterUrl(token)} alt="" draggable={false} />
                            <span>{shortName}</span>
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
              </form>
            </>
          )}
          {manualCode && (
            <label className="chart-lobby-field chart-manual-link">
              <span>{lang === 'vi' ? 'Sao chép mã phòng này' : 'Copy this room code'}</span>
              <input readOnly value={manualCode} onFocus={(event) => event.target.select()} />
            </label>
          )}
        </section>
      </div>
    </div>
  );
};
