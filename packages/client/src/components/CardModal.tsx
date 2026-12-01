import React, { useEffect, useId, useState } from 'react';
import { GameCard } from '@one-monopoly/shared';
import { motion, useReducedMotion } from 'framer-motion';
import { TrendingUp, Wrench, X } from 'lucide-react';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  card: GameCard | null;
  onClose: () => void;
}

const AUTO_CLOSE_SECONDS = 5;

export const CardModal: React.FC<Props> = ({ card, onClose }) => {
  const titleId = useId();
  const reduceMotion = useReducedMotion();
  const { t, lang } = useI18n();
  const [secondsLeft, setSecondsLeft] = useState(AUTO_CLOSE_SECONDS);

  useEffect(() => {
    if (!card) return;
    setSecondsLeft(AUTO_CLOSE_SECONDS);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [card, onClose]);

  if (!card) return null;

  const isMarket = card.type === 'MARKET';
  const Icon = isMarket ? TrendingUp : Wrench;
  const title = (lang === 'vi' && card.titleVi) ? card.titleVi : card.title;
  const description = (lang === 'vi' && card.descriptionVi) ? card.descriptionVi : card.description;
  const actionLabel =
    card.effect.type === 'MOVE_STEPS' || card.effect.type === 'MOVE_TO' || card.effect.type === 'GO_TO_HOLD'
      ? t('card.continueVoyage')
      : t('card.understood');

  return (
    <BoardDialog key={card.id} labelledBy={titleId} onClose={onClose}>
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="chart-dialog-sheet chart-event-sheet"
      >
        <button type="button" aria-label={t('common.close')} className="chart-dialog-close" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>

        <span className="chart-event-icon" aria-hidden="true"><Icon size={26} /></span>
        <p className="chart-dialog-kicker">
          {isMarket ? t('card.marketKicker') : t('card.opsKicker')}
        </p>
        <h3 className="chart-dialog-title" id={titleId}>{title}</h3>
        <p className="chart-dialog-copy">{description}</p>

        <button type="button" onClick={onClose} className="chart-button chart-button-primary chart-button-wide">
          {actionLabel} ({secondsLeft}s)
        </button>
      </motion.div>
    </BoardDialog>
  );
};
