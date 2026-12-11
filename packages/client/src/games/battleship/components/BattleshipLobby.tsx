import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowRight, Check, Copy, Grid2X2, Ship, UsersRound } from 'lucide-react';
import type { BattleshipSettings, CrewId } from '@one-games/battleship-shared';
import type { BattleshipRoomView } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { useDefaultPlayerName } from '../../../auth/useDefaultPlayerName.js';

import { CrewBadge, CrewPicker } from './CrewBadge.js';

interface BattleshipLobbyProps {
  crew: CrewId;
  chooseCrew: (id: CrewId) => void;
  isConnected: boolean;
  initialRoomCode: string;
  room: BattleshipRoomView | null;
  myPlayerId: string | null;
  onCreateRoom: (playerName: string, settings?: Partial<BattleshipSettings>) => Promise<unknown>;
  onPlayVsBot: (
    playerName: string,
    difficulty: 'cadet' | 'captain',
    settings?: Partial<BattleshipSettings>
  ) => Promise<unknown>;
  onJoinRoom: (roomId: string, playerName: string) => Promise<unknown>;
  onUpdateSettings: (settings: Partial<BattleshipSettings>) => Promise<void>;
  onAddBot: (difficulty: 'cadet' | 'captain') => Promise<void>;
  onRemoveBot: () => Promise<void>;
  onStartGame: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

export const BattleshipLobby: React.FC<BattleshipLobbyProps> = ({
  isConnected,
  initialRoomCode,
  crew,
  chooseCrew,
  room,
  myPlayerId,
  onCreateRoom,
  onPlayVsBot,
  onJoinRoom,
  onUpdateSettings,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onLeaveRoom,
}) => {
  const { pick } = useBattleshipText();
  const [mode, setMode] = useState<'solo' | 'host' | 'join'>(initialRoomCode ? 'join' : 'solo');
  const [playerName, setPlayerName] = useDefaultPlayerName('Captain ONE');
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [botDifficulty, setBotDifficulty] = useState<'cadet' | 'captain'>('captain');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [lanBaseUrl, setLanBaseUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!room) {
      setQrDataUrl(null);
      setLanBaseUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const origin = window.location.origin;
      const isLocalhost =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      let qrBase = origin;
      if (isLocalhost) {
        try {
          const res = await fetch('/api/network-info');
          const info = (await res.json()) as { lanUrl?: string };
          if (info.lanUrl) {
            qrBase = info.lanUrl;
            if (!cancelled) setLanBaseUrl(info.lanUrl);
          }
        } catch {
          // ignore network-info failure
        }
      }
      const qrInviteUrl = `${qrBase}/battleship?room=${encodeURIComponent(room.id)}`;
      try {
        const url = await QRCode.toDataURL(qrInviteUrl, { width: 140, margin: 1 });
        if (!cancelled) setQrDataUrl(url);
      } catch {
        // ignore QR errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [room?.id]);

  const nameLabel = pick({
    en: 'Captain name',
    vi: 'Tên thuyền trưởng',
    ko: '함장 이름',
    zh: '舰长名称',
  });
  const deploy = pick({
    en: 'Deploy fleet',
    vi: 'Triển khai đội tàu',
    ko: '함대 배치',
    zh: '部署舰队',
  });
  const hostLabel = pick({ en: 'Host room', vi: 'Tạo phòng', ko: '방 만들기', zh: '创建房间' });
  const joinLabel = pick({ en: 'Join room', vi: 'Vào phòng', ko: '참가하기', zh: '加入房间' });
  const roomCode = pick({ en: 'Room code', vi: 'Mã phòng', ko: '방 코드', zh: '房间码' });

  if (!room) {
    const modes = [
      { id: 'solo', text: pick({ en: 'Solo', vi: 'Chơi đơn', ko: '혼자 하기', zh: '单人' }) },
      { id: 'host', text: hostLabel },
      { id: 'join', text: joinLabel },
    ] as const;
    const launch = async (event: React.FormEvent) => {
      event.preventDefault();
      if (busy || !isConnected) return;
      setBusy(true);
      try {
        if (mode === 'solo') await onPlayVsBot(playerName, botDifficulty);
        else if (mode === 'host') await onCreateRoom(playerName);
        else await onJoinRoom(roomCodeInput.trim(), playerName);
      } finally {
        setBusy(false);
      }
    };
    return (
      <main className="dock-home">
        <section className="dock-hero">
          <div className="dock-intro">
            <h1>{pick({ en: 'Battleship', vi: 'Hải chiến', ko: '배틀쉽', zh: '战舰' })}</h1>
            <p>
              {pick({
                en: 'Hide your fleet. Read the water. Find every rival ship before they find yours.',
                vi: 'Giấu hạm đội, quan sát hải đồ và tìm hết tàu đối thủ trước khi họ tìm ra bạn.',
                ko: '함대를 숨기고 바다를 살펴보세요. 상대보다 먼저 모든 적함을 찾아내세요.',
                zh: '隐藏舰队，观察海图，抢先找出对手的每一艘船。',
              })}
            </p>
            <div className="dock-facts">
              <span>
                <Grid2X2 />
                10 × 10
              </span>
              <span>
                <Ship />
                {pick({ en: '5 ships', vi: '5 tàu', ko: '함선 5척', zh: '5 艘船' })}
              </span>
              <span>
                <UsersRound />1 vs 1
              </span>
            </div>
          </div>
        </section>
        <div className="dock-launch-grid">
          <section className="dock-card dock-setup">
            <div className="dock-section-heading">
              <h2>
                {pick({
                  en: 'Set up match',
                  vi: 'Thiết lập trận đấu',
                  ko: '대전 설정',
                  zh: '设置对局',
                })}
              </h2>
              <span role="status" className="dock-online" data-online={isConnected}>
                {isConnected
                  ? pick({ en: 'Online', vi: 'Trực tuyến', ko: '온라인', zh: '在线' })
                  : pick({ en: 'Connecting', vi: 'Đang kết nối', ko: '연결 중', zh: '连接中' })}
              </span>
            </div>
            <div
              className="dock-modes"
              role="group"
              aria-label={pick({
                en: 'Match mode',
                vi: 'Chế độ đấu',
                ko: '대전 모드',
                zh: '对局模式',
              })}
            >
              {modes.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  aria-pressed={mode === m.id}
                  onClick={() => setMode(m.id)}
                >
                  {m.text}
                </button>
              ))}
            </div>
            <form onSubmit={launch}>
              <div className="dock-fields">
                <label>
                  {nameLabel}
                  <input
                    data-testid="bs-player-name"
                    maxLength={24}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder={nameLabel}
                  />
                </label>
                {mode === 'solo' && (
                  <label>
                    {pick({
                      en: 'Bot difficulty',
                      vi: 'Độ khó của bot',
                      ko: '봇 난이도',
                      zh: '电脑难度',
                    })}
                    <select
                      value={botDifficulty}
                      onChange={(e) =>
                        setBotDifficulty(e.target.value === 'cadet' ? 'cadet' : 'captain')
                      }
                    >
                      <option value="cadet">
                        {pick({ en: 'Cadet', vi: 'Học viên', ko: '사관후보생', zh: '学员' })}
                      </option>
                      <option value="captain">
                        {pick({ en: 'Captain', vi: 'Thuyền trưởng', ko: '함장', zh: '舰长' })}
                      </option>
                    </select>
                  </label>
                )}
                {mode === 'join' && (
                  <label>
                    {roomCode}
                    <input
                      data-testid="bs-join-code-input"
                      maxLength={8}
                      placeholder="ABC123"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    />
                  </label>
                )}
              </div>
              <button
                type="submit"
                className="dock-action"
                disabled={!isConnected || busy || (mode === 'join' && !roomCodeInput.trim())}
                data-testid={
                  mode === 'solo'
                    ? 'bs-play-bot-btn'
                    : mode === 'host'
                      ? 'bs-create-room-btn'
                      : 'bs-join-room-btn'
                }
              >
                {mode === 'solo' ? deploy : mode === 'host' ? hostLabel : joinLabel}
                <ArrowRight size={18} />
              </button>
            </form>
          </section>
          <CrewPicker value={crew} choose={chooseCrew} />
        </div>
      </main>
    );
  }

  const isHost = room.hostId === myPlayerId;
  const inviteUrl = `${window.location.origin}/battleship?room=${encodeURIComponent(room.id)}`;
  const qrDisplayUrl = `${lanBaseUrl || window.location.origin}/battleship?room=${encodeURIComponent(room.id)}`;
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt(
        pick({ en: 'Invite link', vi: 'Liên kết mời', ko: '초대 링크', zh: '邀请链接' }),
        inviteUrl
      );
    }
  };

  return (
    <main className="dock-home dock-room">
      <div className="dock-room-title">
        <div>
          <small>{roomCode}</small>
          <h1 data-testid="bs-room-code">{room.id}</h1>
        </div>
        <button type="button" className="dock-quiet" onClick={onLeaveRoom}>
          {pick({ en: 'Leave room', vi: 'Rời phòng', ko: '방 나가기', zh: '离开房间' })}
        </button>
      </div>
      <div className="dock-launch-grid">
        <section className="dock-card dock-wait">
          <div className="dock-section-heading">
            <h2>{pick({ en: 'Captains', vi: 'Thuyền trưởng', ko: '함장', zh: '舰长' })}</h2>
            <small>{room.players.length} / 2</small>
          </div>
          {[0, 1].map((slot) => {
            const p = room.players[slot];
            if (!p)
              return (
                <div className="dock-berth" key={slot}>
                  <span>
                    {pick({
                      en: 'Waiting for opponent…',
                      vi: 'Đang chờ đối thủ…',
                      ko: '상대 대기 중…',
                      zh: '等待对手…',
                    })}
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      className="dock-quiet"
                      onClick={() => onAddBot(botDifficulty)}
                    >
                      {pick({ en: 'Add bot', vi: 'Thêm bot', ko: '봇 추가', zh: '添加电脑' })}
                    </button>
                  )}
                </div>
              );
            return (
              <div key={p.id} className="dock-berth">
                <CrewBadge crew={p.crew ?? (slot ? 'brine' : 'kitt')} name={p.name} />
                <div className="dock-slot-meta">
                  <span className="dock-online" data-online={p.isOnline}>
                    {p.id === room.hostId
                      ? pick({ en: 'Host', vi: 'Chủ phòng', ko: '방장', zh: '房主' })
                      : p.isBot
                        ? 'AI'
                        : pick({ en: 'Guest', vi: 'Khách', ko: '게스트', zh: '客人' })}
                  </span>
                  {isHost && p.isBot && (
                    <button type="button" className="dock-quiet" onClick={onRemoveBot}>
                      {pick({ en: 'Remove', vi: 'Gỡ bot', ko: '제거', zh: '移除' })}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="dock-rules">
            <label>
              {pick({
                en: 'Bonus turn on hit',
                vi: 'Bắn tiếp khi trúng',
                ko: '명중 시 추가 턴',
                zh: '命中追加回合',
              })}
              <input
                type="checkbox"
                disabled={!isHost}
                checked={room.settings.bonusTurnOnHit}
                onChange={(e) => onUpdateSettings({ bonusTurnOnHit: e.target.checked })}
              />
            </label>
            <label>
              {pick({ en: 'Turn timer', vi: 'Thời gian lượt', ko: '턴 제한 시간', zh: '回合计时' })}
              <select
                value={room.settings.turnTimeSeconds}
                disabled={!isHost}
                onChange={(e) =>
                  onUpdateSettings({
                    turnTimeSeconds: Number(
                      e.target.value
                    ) as BattleshipSettings['turnTimeSeconds'],
                  })
                }
              >
                <option value={0}>{pick({ en: 'Off', vi: 'Tắt', ko: '없음', zh: '关闭' })}</option>
                {[20, 30, 45].map((n) => (
                  <option key={n} value={n}>
                    {n}s
                  </option>
                ))}
              </select>
            </label>
          </div>
          {isHost && (
            <button
              type="button"
              className="dock-action"
              disabled={room.players.length < 2}
              data-testid="bs-start-game-btn"
              onClick={onStartGame}
            >
              {deploy}
              <ArrowRight size={18} />
            </button>
          )}
        </section>
        <section className="dock-card dock-invite">
          <div className="dock-section-heading">
            <h2>
              {pick({
                en: 'Invite a captain',
                vi: 'Mời thuyền trưởng',
                ko: '함장 초대',
                zh: '邀请舰长',
              })}
            </h2>
          </div>
          {qrDataUrl && (
            <img
              alt={pick({
                en: 'Room invitation QR code',
                vi: 'Mã QR mời vào phòng',
                ko: '방 초대 QR 코드',
                zh: '房间邀请二维码',
              })}
              src={qrDataUrl}
            />
          )}
          <span>{qrDisplayUrl}</span>
          <button type="button" className="dock-quiet" onClick={copyInvite}>
            {copiedLink ? <Check size={15} /> : <Copy size={15} />}
            {copiedLink
              ? pick({ en: 'Copied', vi: 'Đã sao chép', ko: '복사됨', zh: '已复制' })
              : pick({
                  en: 'Copy invite link',
                  vi: 'Sao chép liên kết mời',
                  ko: '초대 링크 복사',
                  zh: '复制邀请链接',
                })}
          </button>
        </section>
      </div>
    </main>
  );
};
