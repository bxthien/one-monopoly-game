import { cabinReactions } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  onSendReaction: (emoji: string) => void;
}

export function ReactionFloatingBar({ onSendReaction }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  return (
    <div className="table-reactions" role="group" aria-label={isVi ? 'Biểu cảm' : 'Reactions'}>
      <span className="chart-reaction-label">{isVi ? 'Biểu cảm' : 'Reactions'}</span>
      {Array.from(cabinReactions, ([emoji, name]) => (
        <button key={emoji} type="button" className="chart-reaction" onClick={() => onSendReaction(emoji)}
          aria-label={isVi ? `Gửi ${name}` : `Send ${name}`} title={isVi ? `Gửi ${name}` : `Send ${name}`}>
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
}
