import { cabinReactions } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  onSendReaction: (emoji: string) => void;
  cooldownSeconds?: number;
}

export function ReactionFloatingBar({ onSendReaction, cooldownSeconds = 0 }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const isCoolingDown = cooldownSeconds > 0;
  return (
    <div className="table-reactions" role="group" aria-label={isVi ? 'Biểu cảm' : 'Reactions'}>
      <span className="chart-reaction-label">
        {isVi ? 'Biểu cảm' : 'Reactions'}
        {isCoolingDown && (
          <span className="chart-reaction-cooldown" aria-live="polite">
            {isVi ? `Chờ ${cooldownSeconds}s` : `${cooldownSeconds}s`}
          </span>
        )}
      </span>
      {Array.from(cabinReactions, ([emoji, name]) => (
        <button
          key={emoji}
          type="button"
          className="chart-reaction"
          disabled={isCoolingDown}
          onClick={() => onSendReaction(emoji)}
          aria-label={isVi ? `Gửi ${name}` : `Send ${name}`}
          title={
            isCoolingDown
              ? (isVi ? `Vui lòng chờ ${cooldownSeconds}s để gửi tiếp` : `Wait ${cooldownSeconds}s before reacting again`)
              : (isVi ? `Gửi ${name}` : `Send ${name}`)
          }
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
}
