import { Check, CheckCircle2, ChevronDown, ChevronRight, MapPin, Target } from 'lucide-react';
import { BOARD_TILES, GREEN_FLEET_COST, type GameState, type MissionProgress, type Player } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName, localizeMission, localizeMissionObjective, localizeTileName } from '../i18n/helpers.js';
import './secret-mission.css';

interface Props {
  gameState: GameState;
  player: Player;
  progress: MissionProgress;
  onInspectTile: (tileId: number) => void;
  showTargets: boolean;
  onToggleTargets: () => void;
}

function objectiveHint(objective: MissionProgress['objectives'][number], state: GameState, lang: Language) {
  const tile = objective.tileId === undefined ? undefined : BOARD_TILES[objective.tileId];
  const tileName = tile ? localizeTileName(tile.id, lang) : '';
  const property = tile && state.properties[tile.id];
  if (objective.key === 'innovation' || objective.key === 'green-fleet') {
    if (objective.achieved) {
      return tile
        ? pickText(lang, {
            en: `Achieved at ${tileName}`,
            vi: `Đã đạt tại ${tileName}`,
            ko: `${tileName}에서 달성`,
            zh: `已在 ${tileName} 达成`,
          })
        : pickText(lang, { en: 'Achieved', vi: 'Đã đạt', ko: '달성 완료', zh: '已达成' });
    }
    if (!tile || !property) {
      return objective.key === 'innovation'
        ? pickText(lang, {
            en: 'Own an unmortgaged port and upgrade it one level per visit up to Level 5.',
            vi: 'Mua hoặc giải chấp một cảng, rồi nâng một cấp mỗi lần ghé lại cho đến cấp 5.',
            ko: '저당되지 않은 항만을 보유하고 방문할 때마다 1단계씩 5단계까지 업그레이드하세요.',
            zh: '拥有一座未抵押港口，每次到访升级 1 级直至 5 级。',
          })
        : pickText(lang, {
            en: `Own an unmortgaged port, upgrade to Level 5, then revisit to equip Green Fleet ($${GREEN_FLEET_COST}M).`,
            vi: `Mua hoặc giải chấp một cảng, xây đến cấp 5 rồi quay lại để gắn huy hiệu với giá $${GREEN_FLEET_COST}M.`,
            ko: `저당되지 않은 항만을 5단계까지 업그레이드한 후 재방문해 친환경 선대($${GREEN_FLEET_COST}M)를 장착하세요.`,
            zh: `拥有未抵押港口并升至 5 级，再次到访以 $${GREEN_FLEET_COST}M 装备绿色船队。`,
          });
    }
    if (objective.key === 'green-fleet' && property.containerLevel === 5) {
      return pickText(lang, {
        en: `${tileName} · Revisit port to equip Green Fleet ($${GREEN_FLEET_COST}M).`,
        vi: `${tileName} · Ghé lại cảng để gắn huy hiệu với giá $${GREEN_FLEET_COST}M.`,
        ko: `${tileName} · 재방문해 친환경 선대($${GREEN_FLEET_COST}M)를 장착하세요.`,
        zh: `${tileName} · 再次到访以 $${GREEN_FLEET_COST}M 装备绿色船队。`,
      });
    }
    return objective.key === 'innovation'
      ? pickText(lang, {
          en: `${tileName} · Level ${property.containerLevel}/5. Upgrade one level per visit.`,
          vi: `${tileName} · Cấp ${property.containerLevel}/5. Mỗi lần ghé lại, bạn có thể nâng một cấp.`,
          ko: `${tileName} · Lv.${property.containerLevel}/5. 방문당 1단계 업그레이드.`,
          zh: `${tileName} · 等级 ${property.containerLevel}/5。每次到访可升 1 级。`,
        })
      : pickText(lang, {
          en: `${tileName} · Level ${property.containerLevel}/5. Reach Level 5 then revisit for Green Fleet ($${GREEN_FLEET_COST}M).`,
          vi: `${tileName} · Cấp ${property.containerLevel}/5. Nâng lên cấp 5 rồi quay lại để gắn huy hiệu ($${GREEN_FLEET_COST}M).`,
          ko: `${tileName} · Lv.${property.containerLevel}/5. 5단계 달성 후 재방문하여 친환경 선대($${GREEN_FLEET_COST}M) 장착.`,
          zh: `${tileName} · 等级 ${property.containerLevel}/5。升至 5 级后再次到访装备绿色船队（$${GREEN_FLEET_COST}M）。`,
        });
  }
  if (objective.achieved) {
    return pickText(lang, { en: 'Owned by you', vi: 'Bạn đang sở hữu', ko: '내 소유', zh: '已归你所有' });
  }
  const owner = state.players.find(p => p.id === property?.ownerId);
  return owner
    ? pickText(lang, {
        en: `Owner: ${localizeBotName(owner.name, lang)}`,
        vi: `Chủ sở hữu: ${localizeBotName(owner.name, lang)}`,
        ko: `소유자: ${localizeBotName(owner.name, lang)}`,
        zh: `所有者：${localizeBotName(owner.name, lang)}`,
      })
    : pickText(lang, { en: 'Unowned', vi: 'Chưa có chủ sở hữu', ko: '소유자 없음', zh: '无主' });
}

export function SecretMissionCardView({ gameState, player, progress, onInspectTile, showTargets, onToggleTargets }: Props) {
  const { lang, pick } = useI18n();
  const mission = player.secretMission;
  if (!mission) return null;

  const completed = mission.isCompleted;
  const current = completed ? progress.target : progress.current;
  const localizedMission = localizeMission(mission, lang);
  const title = localizedMission.title.replace(/^Hợp đồng \d+:\s*/i, '');
  const hasMapTargets = progress.objectives.some(objective => !objective.achieved && objective.tileId !== undefined);

  return (
    <section className="mission-tracker" aria-label={pick({ en: 'Secret Mission', vi: 'Hợp đồng bí mật', ko: '비밀 계약', zh: '秘密合同' })} data-completed={completed}>
      <details>
        <summary>
          <span className="mission-tracker-heading">
            <span className="mission-tracker-label">
              {completed ? <CheckCircle2 size={15} aria-hidden="true" /> : <Target size={15} aria-hidden="true" />}
              {completed
                ? pick({ en: 'Claimed', vi: 'Đã nhận thưởng', ko: '보상 수령 완료', zh: '已领取奖励' })
                : pick({ en: 'Secret Mission', vi: 'Hợp đồng bí mật', ko: '비밀 계약', zh: '秘密合同' })}
            </span>
            <span className="mission-tracker-reward" aria-label={pick({
              en: `Reward $${mission.reward}M`,
              vi: `Thưởng ${mission.reward} triệu USD`,
              ko: `보상 $${mission.reward}M`,
              zh: `奖励 $${mission.reward}M`,
            })}>+${mission.reward}M</span>
          </span>
          <span className="mission-tracker-title">{title}<ChevronDown size={16} aria-hidden="true" /></span>
          <span className="mission-tracker-progress">
            <progress aria-label={pick({ en: 'Contract progress', vi: 'Tiến độ hợp đồng', ko: '계약 진행률', zh: '合同进度' })} value={current} max={progress.target} />
            <span>{current}/{progress.target} {pick({ en: 'objectives', vi: 'mục tiêu', ko: '목표', zh: '项指标' })}</span>
          </span>
        </summary>
        <div className="mission-tracker-details">
          {completed ? (
            <>
              <p>{localizedMission.description}</p>
              <p className="mission-tracker-payout">
                {pick({
                  en: 'Reward was credited to your balance upon completion.',
                  vi: 'Phần thưởng đã được cộng vào số dư khi bạn hoàn thành hợp đồng.',
                  ko: '계약 완료 시 보상이 잔액에 자동 지급되었습니다.',
                  zh: '完成合同时奖励已自动计入余额。',
                })}
              </p>
            </>
          ) : (
            <>
              {progress.objectives.length > progress.target && (
                <p>
                  {pick({
                    en: `Complete any ${progress.target} of ${progress.objectives.length} objectives.`,
                    vi: `Chọn ${progress.target} trong ${progress.objectives.length} tuyến dịch vụ bất kỳ.`,
                    ko: `${progress.objectives.length}개 중 임의의 ${progress.target}개 목표를 달성하세요.`,
                    zh: `完成 ${progress.objectives.length} 项中的任意 ${progress.target} 项。`,
                  })}
                </p>
              )}
              <ul className="mission-objectives">
                {progress.objectives.map(objective => {
                  const { tileId, key, label, achieved } = objective;
                  const hint = objectiveHint(objective, gameState, lang);
                  const row = (
                    <>
                      <span className="mission-check" aria-hidden="true">{achieved && <Check size={12} strokeWidth={3} />}</span>
                      <span className="mission-objective-text">
                        <strong>
                          {key === 'innovation' || key === 'green-fleet'
                            ? localizeMissionObjective(key, label, lang)
                            : tileId !== undefined
                              ? localizeTileName(tileId, lang)
                              : label}
                        </strong>
                        {hint && <small>{hint}</small>}
                      </span>
                      {tileId !== undefined && <ChevronRight size={14} aria-hidden="true" />}
                    </>
                  );
                  return (
                    <li key={key} data-achieved={achieved}>
                      {tileId === undefined ? <div className="mission-objective">{row}</div> : (
                        <button type="button" className="mission-objective" data-mission-tile={tileId} onClick={() => onInspectTile(tileId)}>{row}</button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {(hasMapTargets || showTargets) && (
                <button type="button" className="mission-map-toggle" aria-pressed={showTargets} onClick={onToggleTargets}>
                  <MapPin size={15} aria-hidden="true" /> {pick({ en: 'Highlight on Board', vi: 'Đánh dấu trên bàn cờ', ko: '보드에 표시', zh: '在棋盘上高亮' })}
                </button>
              )}
              <p className="mission-tracker-payout">
                {pick({
                  en: 'Reward automatically credited upon completion.',
                  vi: 'Thưởng tự động khi hoàn thành.',
                  ko: '완료 시 보상이 자동 지급됩니다.',
                  zh: '完成后自动发放奖励。',
                })}
              </p>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
