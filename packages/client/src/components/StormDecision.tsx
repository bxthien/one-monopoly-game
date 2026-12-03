import { useId } from 'react';
import { ChevronRight, CloudLightning, Waves } from 'lucide-react';
import { BOARD_TILES, OneMonopolyEngine, STORM_DRIFT_STEPS, STORM_TUG_FEE } from '@one-monopoly/shared';
import type { GameAction, GameState } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';

interface Props {
  gameState: GameState;
  isMyTurn: boolean;
  onAction: (action: GameAction) => void;
}

export function StormDecision({ gameState, isMyTurn, onAction }: Props) {
  const titleId = useId();
  const { lang, t, pick } = useI18n();
  const captain = gameState.players[gameState.activePlayerIndex];
  const captainName = localizeBotName(captain.name, lang);
  const destination = BOARD_TILES[(captain.position + STORM_DRIFT_STEPS + BOARD_TILES.length) % BOARD_TILES.length];
  const destinationName = localizeTileName(destination.id, lang);
  const property = gameState.properties[destination.id];
  const owner = gameState.players.find((player) => player.id === property?.ownerId);
  const canHireTug = captain.balance >= STORM_TUG_FEE;
  const steps = Math.abs(STORM_DRIFT_STEPS);

  let arrivalCost = '';
  if (destination.price !== undefined && !property?.ownerId) {
    arrivalCost = captain.balance >= destination.price
      ? pick({
          en: `Available to buy for $${destination.price}M`,
          vi: `Có thể mua với giá $${destination.price}M`,
          ko: `$${destination.price}M에 매입 가능`,
          zh: `可以 $${destination.price}M 购买`,
        })
      : pick({
          en: `Price $${destination.price}M · Insufficient balance`,
          vi: `Giá mua $${destination.price}M · Chưa đủ số dư để mua`,
          ko: `매입가 $${destination.price}M · 잔액 부족`,
          zh: `价格 $${destination.price}M · 余额不足`,
        });
  } else if (property?.isMortgaged) {
    arrivalCost = pick({
      en: 'Toll $0M · Mortgaged port',
      vi: 'Cước $0M · Cảng đã thế chấp',
      ko: '통행료 $0M · 저당 항만',
      zh: '通行费 $0M · 港口已抵押',
    });
  } else if (owner?.id === captain.id) {
    arrivalCost = isMyTurn
      ? pick({
          en: 'Toll $0M · Your port',
          vi: 'Cước $0M · Cảng của bạn',
          ko: '통행료 $0M · 내 항만',
          zh: '通行费 $0M · 你的港口',
        })
      : pick({
          en: `Toll $0M · ${captainName}'s port`,
          vi: `Cước $0M · Cảng của ${captainName}`,
          ko: `통행료 $0M · ${captainName} 소유 항만`,
          zh: `通行费 $0M · ${captainName} 的港口`,
        });
  } else if (owner && !owner.isBankrupt) {
    const rent = OneMonopolyEngine.calculateRent(gameState, destination.id, gameState.dice);
    arrivalCost = pick({
      en: `Listed toll $${rent}M`,
      vi: `Cước niêm yết $${rent}M`,
      ko: `공시 통행료 $${rent}M`,
      zh: `挂牌通行费 $${rent}M`,
    });
  }

  return (
    <section className="chart-action-panel chart-storm-decision" aria-labelledby={titleId}>
      <h3 id={titleId} className="chart-action-title">
        <CloudLightning size={20} aria-hidden="true" /> {t('storm.title')}
      </h3>
      {isMyTurn ? (
        <>
          <button type="button" className="chart-button chart-storm-choice chart-storm-tug-choice" disabled={!canHireTug}
            onClick={() => onAction({ type: 'RESOLVE_STORM', choice: 'TUG' })}>
            <img className="storm-tug-portrait" src="/models/storm/harbor-tug.webp" width="68" height="51" alt="" />
            <span>
              <strong>{t('storm.tugTitle')} · ${STORM_TUG_FEE}M</strong>
              <small>
                {canHireTug
                  ? t('storm.tugDesc')
                  : pick({
                      en: `Balance $${captain.balance}M — not enough to hire a tug.`,
                      vi: `Số dư $${captain.balance}M, chưa đủ để gọi tàu kéo.`,
                      ko: `잔액 $${captain.balance}M — 예인선 호출 자금이 부족합니다.`,
                      zh: `余额 $${captain.balance}M，不足以呼叫拖轮。`,
                    })}
              </small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
          <button type="button" className="chart-button chart-storm-choice"
            onClick={() => onAction({ type: 'RESOLVE_STORM', choice: 'DRIFT' })}>
            <Waves aria-hidden="true" />
            <span>
              <strong>
                {t('storm.driftTitle')} · {pick({
                  en: `Back ${steps} tiles`,
                  vi: `Lùi ${steps} ô`,
                  ko: `${steps}칸 후퇴`,
                  zh: `后退 ${steps} 格`,
                })}
              </strong>
              <small>{destinationName}{arrivalCost && <><br />{arrivalCost}</>}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
          <p className="chart-action-copy">
            {pick({
              en: 'If time runs out, the vessel will automatically drift back.',
              vi: 'Hết giờ, tàu sẽ tự động trôi lùi.',
              ko: '시간이 초과되면 선박이 자동으로 표류 후퇴합니다.',
              zh: '超时后船只将自动漂流后退。',
            })}
          </p>
        </>
      ) : (
        <p className="chart-action-copy" role="status">
          {pick({
            en: <><strong>{captainName}</strong> is deciding how to weather the storm. If drifting, the vessel moves back {steps} tiles to <strong>{destinationName}</strong>.{arrivalCost && <> {arrivalCost}.</>}</>,
            vi: <><strong>{captainName}</strong> đang chọn cách vượt bão. Nếu thả trôi, tàu sẽ lùi {steps} ô đến <strong>{destinationName}</strong>.{arrivalCost && <> {arrivalCost}.</>}</>,
            ko: <><strong>{captainName}</strong>이(가) 폭풍 대응을 선택 중입니다. 표류 시 <strong>{destinationName}</strong>(으)로 {steps}칸 후퇴합니다.{arrivalCost && <> {arrivalCost}.</>}</>,
            zh: <><strong>{captainName}</strong> 正在选择应对风暴的方式。若选择漂流，船只将后退 {steps} 格至 <strong>{destinationName}</strong>。{arrivalCost && <> {arrivalCost}。</>}</>,
          })}
        </p>
      )}
    </section>
  );
}
