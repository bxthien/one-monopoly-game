import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Bot, Check, Copy, Play, Ship, Users, Wifi } from 'lucide-react';
import type { BattleshipSettings } from '@one-games/battleship-shared';
import type { BattleshipRoomView } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

interface BattleshipLobbyProps {
  isConnected: boolean;
  initialRoomCode: string;
  room: BattleshipRoomView | null;
  myPlayerId: string | null;
  onCreateRoom: (playerName: string, settings?: Partial<BattleshipSettings>) => Promise<any>;
  onPlayVsBot: (
    playerName: string,
    difficulty: 'cadet' | 'captain',
    settings?: Partial<BattleshipSettings>
  ) => Promise<any>;
  onJoinRoom: (roomId: string, playerName: string) => Promise<any>;
  onUpdateSettings: (settings: Partial<BattleshipSettings>) => Promise<void>;
  onAddBot: (difficulty: 'cadet' | 'captain') => Promise<void>;
  onRemoveBot: () => Promise<void>;
  onStartGame: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

export const BattleshipLobby: React.FC<BattleshipLobbyProps> = ({
  isConnected,
  initialRoomCode,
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
  const [playerName, setPlayerName] = useState('Captain ONE');
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [botDifficulty, setBotDifficulty] = useState<'cadet' | 'captain'>('captain');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [lanBaseUrl, setLanBaseUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!room) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/network-info');
        const info = (await res.json()) as { lanUrl?: string };
        const base = info.lanUrl || window.location.origin;
        if (!cancelled) setLanBaseUrl(base);
        const inviteUrl = `${base}/battleship?room=${encodeURIComponent(room.id)}`;
        const url = await QRCode.toDataURL(inviteUrl, { width: 140, margin: 1 });
        if (!cancelled) setQrDataUrl(url);
      } catch {
        const inviteUrl = `${window.location.origin}/battleship?room=${encodeURIComponent(room.id)}`;
        try {
          const url = await QRCode.toDataURL(inviteUrl, { width: 140, margin: 1 });
          if (!cancelled) setQrDataUrl(url);
        } catch {
          // ignore QR errors
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [room?.id]);

  if (!room) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E1007A]/10 text-[#E1007A] flex items-center justify-center">
              <Ship size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {pick({
                  en: 'Create Match or Solo vs Bot',
                  vi: 'Tạo phòng hoặc Đấu Bot',
                  ko: '방 만들기 / AI 대전',
                  zh: '创建房间或人机对战',
                })}
              </h2>
              <p className="text-xs text-slate-500">
                {isConnected
                  ? pick({ en: 'Server connected', vi: 'Đã kết nối máy chủ', ko: '서버 연결됨', zh: '服务器已连接' })
                  : pick({ en: 'Connecting...', vi: 'Đang kết nối...', ko: '연결 중...', zh: '连接中...' })}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              {pick({ en: 'Captain Name', vi: 'Tên thuyền trưởng', ko: '선장 이름', zh: '船长名称' })}
            </label>
            <input
              type="text"
              maxLength={24}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              data-testid="bs-player-name"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#E1007A]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="flex items-center gap-1.5">
                <Bot size={15} className="text-[#E1007A]" />
                {pick({ en: 'Bot Difficulty', vi: 'Độ khó Bot', ko: 'AI 난이도', zh: 'AI 难度' })}
              </span>
              <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
                {(['cadet', 'captain'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBotDifficulty(lvl)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold capitalize transition-colors ${
                      botDifficulty === lvl
                        ? 'bg-[#E1007A] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={!isConnected || busy}
              data-testid="bs-play-bot-btn"
              onClick={async () => {
                setBusy(true);
                await onPlayVsBot(playerName, botDifficulty);
                setBusy(false);
              }}
              className="w-full py-2.5 rounded-xl bg-[#E1007A] hover:bg-[#c5006b] disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Play size={16} />
              {pick({ en: 'Play vs Bot Now', vi: 'Đấu ngay với Bot', ko: 'AI와 바로 대결', zh: '立即与 AI 对战' })}
            </button>
          </div>

          <button
            type="button"
            disabled={!isConnected || busy}
            data-testid="bs-create-room-btn"
            onClick={async () => {
              setBusy(true);
              await onCreateRoom(playerName);
              setBusy(false);
            }}
            className="w-full py-2.5 rounded-xl border-2 border-[#E1007A] text-[#E1007A] hover:bg-[#E1007A]/5 disabled:opacity-50 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Users size={16} />
            {pick({ en: 'Create 1v1 PvP Room', vi: 'Tạo phòng PvP 2 người', ko: '1v1 PvP 방 만들기', zh: '创建双人 PvP 房间' })}
          </button>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h2 className="text-lg font-black text-slate-900">
              {pick({ en: 'Join with Room Code', vi: 'Vào phòng bằng mã', ko: '방 코드로 참가', zh: '通过房间码加入' })}
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                {pick({ en: '6-Character Room Code', vi: 'Mã phòng 6 ký tự', ko: '6자리 방 코드', zh: '6位房间码' })}
              </label>
              <input
                type="text"
                maxLength={8}
                placeholder="ABC123"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                data-testid="bs-join-code-input"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-mono font-bold tracking-widest uppercase focus:outline-none focus:border-[#E1007A]"
              />
            </div>
            <button
              type="button"
              disabled={!isConnected || busy || !roomCodeInput.trim()}
              data-testid="bs-join-room-btn"
              onClick={async () => {
                setBusy(true);
                await onJoinRoom(roomCodeInput.trim(), playerName);
                setBusy(false);
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-extrabold text-sm transition-colors"
            >
              {pick({ en: 'Join Room', vi: 'Vào phòng', ko: '입장하기', zh: '加入房间' })}
            </button>
          </div>

          <div className="rounded-xl bg-cyan-50/70 border border-cyan-200/80 p-4 text-xs text-cyan-950 space-y-1.5">
            <p className="font-extrabold">
              {pick({ en: 'ONE Fleet Rules (10×10)', vi: 'Luật Hải Chiến ONE (10×10)', ko: 'ONE 함대 규칙 (10×10)', zh: 'ONE 舰队规则 (10×10)' })}
            </p>
            <p className="text-cyan-900/80 leading-relaxed">
              {pick({
                en: 'Deploy 5 ONE vessels (sizes 5, 4, 3, 3, 2). Sink all 17 enemy hull cells before your fleet goes down.',
                vi: 'Bố trí 5 tàu ONE (cỡ 5, 4, 3, 3, 2). Đánh chìm toàn bộ 17 ô tàu địch trước khi hạm đội của bạn bị tiêu diệt.',
                ko: '5척의 ONE 선박(5, 4, 3, 3, 2)을 배치하고 상대 함대 17칸을 먼저 격침하세요.',
                zh: '部署 5 艘 ONE 船只（长度 5, 4, 3, 3, 2），率先击沉敌方全部 17 格舰体即可获胜。',
              })}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isHost = room.hostId === myPlayerId;
  const hasBot = room.players.some((p) => p.isBot);
  const inviteUrl = `${lanBaseUrl || window.location.origin}/battleship?room=${encodeURIComponent(room.id)}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt('Invite link:', inviteUrl);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {pick({ en: 'Room Code', vi: 'Mã phòng', ko: '방 코드', zh: '房间号' })}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span data-testid="bs-room-code" className="text-2xl font-mono font-black tracking-widest text-[#E1007A]">
                {room.id}
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copiedLink
                  ? pick({ en: 'Copied', vi: 'Đã chép', ko: '복사됨', zh: '已复制' })
                  : pick({ en: 'Invite Link', vi: 'Link mời', ko: '초대 링크', zh: '邀请链接' })}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            {pick({ en: 'Leave Room', vi: 'Rời phòng', ko: '방 나가기', zh: '离开房间' })}
          </button>
        </div>

        {/* Players */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            {pick({ en: 'Captains (2)', vi: 'Người chơi (2)', ko: '플레이어 (2)', zh: '玩家 (2)' })}
          </h3>
          {[0, 1].map((idx) => {
            const p = room.players[idx];
            if (!p) {
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-dashed border-slate-300 px-4 py-3 flex items-center justify-between text-xs text-slate-500"
                >
                  <span>{pick({ en: 'Waiting for opponent...', vi: 'Đang chờ đối thủ vào phòng...', ko: '상대방 대기 중...', zh: '等待对手加入...' })}</span>
                  {isHost && !hasBot && (
                    <button
                      type="button"
                      onClick={() => onAddBot(botDifficulty)}
                      className="px-2.5 py-1 rounded-lg bg-[#E1007A]/10 text-[#E1007A] font-bold hover:bg-[#E1007A]/20"
                    >
                      + {pick({ en: 'Add Bot', vi: 'Thêm Bot', ko: '봇 추가', zh: '添加 AI' })}
                    </button>
                  )}
                </div>
              );
            }
            return (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Wifi size={14} className={p.isOnline ? 'text-emerald-500' : 'text-slate-300'} />
                  <span className="font-bold text-sm text-slate-900">{p.name}</span>
                  {p.id === room.hostId && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-pink-100 text-[#E1007A]">
                      HOST
                    </span>
                  )}
                  {p.id === myPlayerId && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                      {pick({ en: 'YOU', vi: 'BẠN', ko: '나', zh: '你' })}
                    </span>
                  )}
                </div>
                {isHost && p.isBot && (
                  <button
                    type="button"
                    onClick={onRemoveBot}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    {pick({ en: 'Remove', vi: 'Gỡ Bot', ko: '제거', zh: '移除' })}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Settings */}
        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-slate-700">
              {pick({ en: 'Bonus turn on hit', vi: 'Bắn trúng được bắn tiếp', ko: '명중 시 추가 턴', zh: '命中继续开火' })}
            </span>
            <input
              type="checkbox"
              disabled={!isHost}
              checked={room.settings.bonusTurnOnHit}
              onChange={(e) => onUpdateSettings({ bonusTurnOnHit: e.target.checked })}
              className="accent-[#E1007A] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-slate-700">
              {pick({ en: 'Turn timer', vi: 'Thời gian lượt', ko: '턴 제한 시간', zh: '回合限时' })}
            </span>
            <select
              disabled={!isHost}
              value={room.settings.turnTimeSeconds}
              onChange={(e) =>
                onUpdateSettings({
                  turnTimeSeconds: Number(e.target.value) as BattleshipSettings['turnTimeSeconds'],
                })
              }
              className="font-bold text-slate-800 bg-transparent focus:outline-none"
            >
              <option value={0}>{pick({ en: 'Off', vi: 'Tắt', ko: '없음', zh: '关闭' })}</option>
              <option value={20}>20s</option>
              <option value={30}>30s</option>
              <option value={45}>45s</option>
            </select>
          </label>
        </div>

        {isHost && (
          <button
            type="button"
            disabled={room.players.length < 2}
            data-testid="bs-start-game-btn"
            onClick={onStartGame}
            className="w-full py-3 rounded-xl bg-[#E1007A] hover:bg-[#c5006b] disabled:opacity-40 text-white font-black text-sm shadow-sm transition-colors"
          >
            {pick({ en: 'Start Fleet Deployment', vi: 'Bắt đầu xếp đội tàu', ko: '함대 배치 시작', zh: '开始部署舰队' })}
          </button>
        )}
      </div>

      {/* QR Invite card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex flex-col items-center justify-center text-center gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          {pick({ en: 'Scan to Join (LAN)', vi: 'Quét QR để vào phòng', ko: 'QR 스캔 입장', zh: '扫码加入房间' })}
        </span>
        {qrDataUrl ? (
          <img src={qrDataUrl} alt="Room QR" className="w-36 h-36 rounded-xl border border-slate-100" />
        ) : (
          <div className="w-36 h-36 rounded-xl bg-slate-100 animate-pulse" />
        )}
        <p className="text-[11px] text-slate-500 break-all">{inviteUrl}</p>
      </div>
    </div>
  );
};
