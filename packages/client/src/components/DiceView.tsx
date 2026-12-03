import React from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  dice: [number, number];
  isRolling?: boolean;
  hasRolled?: boolean;
  is3D?: boolean;
  canRoll?: boolean;
  onRoll?: () => void;
}

// Hàm render các chấm tròn (pips) của xúc xắc
const renderPips = (value: number, pipColor = '#FFFFFF') => {
  const pipMap: Record<number, number[][]> = {
    1: [[50, 50]],
    2: [[25, 25], [75, 75]],
    3: [[25, 25], [50, 50], [75, 75]],
    4: [[25, 25], [25, 75], [75, 25], [75, 75]],
    5: [[25, 25], [25, 75], [50, 50], [75, 25], [75, 75]],
    6: [[25, 25], [25, 50], [25, 75], [75, 25], [75, 50], [75, 75]],
  };

  const pips = pipMap[value] || pipMap[1];

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full p-1.5">
      {pips.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="11" fill={pipColor} />
      ))}
    </svg>
  );
};

// Component Viên Xúc Xắc 3D Khối Hộp (3D Cube Die)
interface DieProps {
  value: number;
  isRolling: boolean;
  theme: 'magenta' | 'navy';
  interactive?: boolean;
}

const Die3D: React.FC<DieProps> = ({ value, isRolling, theme, interactive = false }) => {
  const isMagenta = theme === 'magenta';
  const topBg = isMagenta
    ? 'bg-gradient-to-br from-[#FF1A8C] via-[#E1007A] to-[#B80063]'
    : 'bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#020617]';
  const frontBg = isMagenta ? 'bg-[#7A0042]' : 'bg-[#060b14]';
  const rightBg = isMagenta ? 'bg-[#5C0032]' : 'bg-[#02040a]';
  const leftBg = isMagenta ? 'bg-[#8F004D]' : 'bg-[#0e1726]';

  // Số hiển thị trên các mặt lân cận
  const frontValue = value === 6 ? 2 : value + 1;
  const rightValue = value === 1 ? 4 : (value + 2) % 6 || 6;

  return (
    <div className="chart-die-3d relative w-14 h-14 flex items-center justify-center">
      {/* Khối Lập Phương 3D (Cube) */}
      <motion.div
        className={`w-12 h-12 relative ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
        style={{
          transformStyle: 'preserve-3d',
        }}
        animate={
          isRolling
            ? {
                rotateX: [0, 360, 720, 1080],
                rotateY: [0, -360, -720, -1080],
                rotateZ: [0, 180, 360, 540],
                y: [0, -28, 0, -14, 0],
                scale: [1, 1.15, 1, 1.05, 1],
              }
            : {
                rotateX: -26,
                rotateY: 28,
                rotateZ: 0,
                y: 0,
                scale: 1,
              }
        }
        whileHover={interactive ? { scale: 1.1, y: -4 } : undefined}
        whileTap={interactive ? { scale: 0.94 } : undefined}
        transition={
          isRolling
            ? { duration: 0.45, repeat: Infinity, ease: 'linear' }
            : { duration: 0.15, ease: 'easeOut' }
        }
      >
        {/* MẶT TRÊN (TOP FACE - Hiển thị giá trị xúc xắc chính xác của lượt gieo) */}
        <div
          className={`absolute inset-0 rounded-[4px] flex items-center justify-center ${topBg} ${
            !isRolling ? 'border-2 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)]' : 'border border-white/40'
          }`}
          style={{
            transform: 'rotateX(90deg) translateZ(24px)',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/30 pointer-events-none rounded-[3px]" />
          {renderPips(value, '#FFFFFF')}
        </div>

        {/* MẶT TRƯỚC (FRONT FACE - Nhìn xiên từ dưới lên, làm mờ pips để không nhầm với mặt trên) */}
        <div
          className={`absolute inset-0 rounded-[4px] border border-black/40 flex items-center justify-center ${frontBg}`}
          style={{
            transform: 'rotateX(0deg) translateZ(24px)',
          }}
        >
          {renderPips(frontValue, 'rgba(255,255,255,0.4)')}
        </div>

        {/* MẶT PHẢI (RIGHT FACE - Nhìn xiên từ cạnh, làm mờ pips) */}
        <div
          className={`absolute inset-0 rounded-[4px] border border-black/50 flex items-center justify-center ${rightBg}`}
          style={{
            transform: 'rotateY(90deg) translateZ(24px)',
          }}
        >
          {renderPips(rightValue, 'rgba(255,255,255,0.3)')}
        </div>

        {/* MẶT TRÁI (LEFT FACE) */}
        <div
          className={`absolute inset-0 rounded-[4px] border border-black/40 ${leftBg}`}
          style={{
            transform: 'rotateY(-90deg) translateZ(24px)',
          }}
        />

        {/* MẶT ĐÁY (BOTTOM FACE) */}
        <div
          className="absolute inset-0 rounded-[4px] bg-black/80"
          style={{
            transform: 'rotateX(-90deg) translateZ(24px)',
          }}
        />
      </motion.div>
    </div>
  );
};

const Die2D: React.FC<DieProps> = ({ value, isRolling, theme }) => (
  <span className="chart-die-2d relative block">
    <span className={`chart-die chart-die-${theme}`} data-rolling={isRolling}>
      {renderPips(value, 'currentColor')}
    </span>
  </span>
);

export const DiceView: React.FC<Props> = ({
  dice,
  isRolling = false,
  hasRolled = false,
  is3D = true,
  canRoll = false,
  onRoll,
}) => {
  const { pick, t } = useI18n();
  const [d1, d2] = dice;
  const isDouble = d1 === d2;
  const Die = is3D ? Die3D : Die2D;
  const interactive = canRoll && Boolean(onRoll) && !isRolling;

  const diceFaces = (
    <>
      <Die value={d1} isRolling={isRolling} theme="magenta" interactive={interactive} />
      <Die value={d2} isRolling={isRolling} theme="navy" interactive={interactive} />
    </>
  );

  return (
    <div
      className="flex flex-col items-center gap-2 select-none"
      style={{ transformStyle: 'preserve-3d' }}
    >
      {interactive ? (
        <button
          type="button"
          data-testid="board-dice-roll-btn"
          onClick={onRoll}
          onPointerDown={(e) => e.stopPropagation()}
          title={pick({ en: 'Click dice to roll [Space]', vi: 'Nhấn vào xúc xắc để tung [Space]', ko: '주사위를 클릭해 굴리기 [Space]', zh: '点击骰子掷骰 [Space]' })}
          aria-label={pick({ en: 'Click dice to roll', vi: 'Nhấn vào xúc xắc để tung', ko: '주사위를 클릭해 굴리기', zh: '点击骰子掷骰' })}
          className={`group flex flex-col items-center gap-2 bg-transparent border-0 p-2 rounded-2xl cursor-pointer transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-[#E1007A] ${
            !is3D ? 'hover:scale-105 active:scale-95' : ''
          }`}
          style={{ transformStyle: is3D ? 'preserve-3d' : undefined }}
        >
          <div
            className={`flex items-center justify-center ${is3D ? 'gap-6' : 'gap-2'}`}
            style={{ transformStyle: is3D ? 'preserve-3d' : undefined }}
          >
            {diceFaces}
          </div>
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E1007A] text-white border border-white/80 shadow-[0_4px_12px_rgba(225,0,122,0.45)] animate-pulse group-hover:animate-none group-hover:scale-105 transition-transform"
            style={{ transform: is3D ? 'translateZ(18px)' : undefined }}
          >
            🎲 {pick({ en: 'Click to roll', vi: 'Nhấn để tung', ko: '클릭하여 굴리기', zh: '点击掷骰' })}
          </span>
        </button>
      ) : (
        <div
          className={`flex items-center justify-center ${is3D ? 'gap-6' : 'gap-2'}`}
          style={{ transformStyle: is3D ? 'preserve-3d' : undefined }}
          role="img"
          aria-label={isRolling
            ? t('actions.rolling')
            : pick({ en: `Dice: ${d1} and ${d2}`, vi: `Xúc xắc: ${d1} và ${d2}`, ko: `주사위: ${d1}, ${d2}`, zh: `骰子：${d1} 和 ${d2}` })}
        >
          {diceFaces}
        </div>
      )}

      {/* Hiển thị số nút rõ ràng khi đã gieo xong */}
      {!isRolling && hasRolled && !interactive && (
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100/90 text-amber-950 border border-amber-400/80 shadow-xs tracking-wider"
          style={{ transform: is3D ? 'translateZ(15px)' : undefined }}
        >
          🎲 {d1} + {d2} = <strong>{d1 + d2}</strong>
        </span>
      )}

      {/* Thông báo đổ đôi */}
      {isDouble && !isRolling && hasRolled && !interactive && (
        <motion.span
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="chart-double-result"
          style={{ transform: is3D ? 'translateZ(20px)' : undefined }}
        >
          {t('common.doubleRoll', { d1, d2 })}<span>{t('common.doubleRollHint')}</span>
        </motion.span>
      )}
    </div>
  );
};
