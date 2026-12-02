import { Check, CheckCircle2, ChevronDown, ChevronRight, MapPin, Target } from 'lucide-react';
import { BOARD_TILES, GREEN_FLEET_COST, type GameState, type MissionProgress, type Player } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import './secret-mission.css';

interface Props {
  gameState: GameState;
  player: Player;
  progress: MissionProgress;
  onInspectTile: (tileId: number) => void;
  showTargets: boolean;
  onToggleTargets: () => void;
}

function objectiveHint(objective: MissionProgress['objectives'][number], state: GameState, isVi: boolean) {
  const tile = objective.tileId === undefined ? undefined : BOARD_TILES[objective.tileId];
  const property = tile && state.properties[tile.id];
  if (objective.key === 'innovation' || objective.key === 'green-fleet') {
    if (objective.achieved) return tile ? (isVi ? `Đã đạt tại ${tile.name}` : `Achieved at ${tile.name}`) : (isVi ? 'Đã đạt' : 'Achieved');
    if (!tile || !property) return objective.key === 'innovation'
      ? (isVi ? 'Mua hoặc giải chấp một cảng, rồi nâng một cấp mỗi lần ghé lại cho đến cấp 5.' : 'Own an unmortgaged port and upgrade it one level per visit up to Level 5.')
      : (isVi ? `Mua hoặc giải chấp một cảng, xây đến cấp 5 rồi quay lại để gắn huy hiệu với giá $${GREEN_FLEET_COST}M.` : `Own an unmortgaged port, upgrade to Level 5, then revisit to equip Green Fleet ($${GREEN_FLEET_COST}M).`);
    if (objective.key === 'green-fleet' && property.containerLevel === 5) {
      return isVi
        ? `${tile.name} · Ghé lại cảng để gắn huy hiệu với giá $${GREEN_FLEET_COST}M.`
        : `${tile.name} · Revisit port to equip Green Fleet ($${GREEN_FLEET_COST}M).`;
    }
    return objective.key === 'innovation'
      ? (isVi ? `${tile.name} · Cấp ${property.containerLevel}/5. Mỗi lần ghé lại, bạn có thể nâng một cấp.` : `${tile.name} · Level ${property.containerLevel}/5. Upgrade one level per visit.`)
      : (isVi ? `${tile.name} · Cấp ${property.containerLevel}/5. Nâng lên cấp 5 rồi quay lại để gắn huy hiệu ($${GREEN_FLEET_COST}M).` : `${tile.name} · Level ${property.containerLevel}/5. Reach Level 5 then revisit for Green Fleet ($${GREEN_FLEET_COST}M).`);
  }
  if (objective.achieved) return isVi ? 'Bạn đang sở hữu' : 'Owned by you';
  const owner = state.players.find(player => player.id === property?.ownerId);
  return owner ? (isVi ? `Chủ sở hữu: ${owner.name}` : `Owner: ${owner.name}`) : (isVi ? 'Chưa có chủ sở hữu' : 'Unowned');
}

export function SecretMissionCardView({ gameState, player, progress, onInspectTile, showTargets, onToggleTargets }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const mission = player.secretMission;
  if (!mission) return null;

  const completed = mission.isCompleted;
  const current = completed ? progress.target : progress.current;
  const title = mission.title.replace(/^Hợp đồng \d+:\s*/i, '');
  const hasMapTargets = progress.objectives.some(objective => !objective.achieved && objective.tileId !== undefined);

  return (
    <section className="mission-tracker" aria-label={isVi ? 'Hợp đồng bí mật' : 'Secret Mission'} data-completed={completed}>
      <details>
        <summary>
          <span className="mission-tracker-heading">
            <span className="mission-tracker-label">
              {completed ? <CheckCircle2 size={15} aria-hidden="true" /> : <Target size={15} aria-hidden="true" />}
              {completed ? (isVi ? 'Đã nhận thưởng' : 'Claimed') : (isVi ? 'Hợp đồng bí mật' : 'Secret Mission')}
            </span>
            <span className="mission-tracker-reward" aria-label={isVi ? `Thưởng ${mission.reward} triệu USD` : `Reward $${mission.reward}M`}>+${mission.reward}M</span>
          </span>
          <span className="mission-tracker-title">{title}<ChevronDown size={16} aria-hidden="true" /></span>
          <span className="mission-tracker-progress">
            <progress aria-label={isVi ? 'Tiến độ hợp đồng' : 'Contract progress'} value={current} max={progress.target} />
            <span>{current}/{progress.target} {isVi ? 'mục tiêu' : 'objectives'}</span>
          </span>
        </summary>
        <div className="mission-tracker-details">
          {completed ? (
            <>
              <p>{mission.description}</p>
              <p className="mission-tracker-payout">{isVi ? 'Phần thưởng đã được cộng vào số dư khi bạn hoàn thành hợp đồng.' : 'Reward was credited to your balance upon completion.'}</p>
            </>
          ) : (
            <>
              {progress.objectives.length > progress.target && <p>{isVi ? `Chọn ${progress.target} trong ${progress.objectives.length} tuyến dịch vụ bất kỳ.` : `Complete any ${progress.target} of ${progress.objectives.length} objectives.`}</p>}
              <ul className="mission-objectives">
                {progress.objectives.map(objective => {
                  const { tileId, key, label, achieved } = objective;
                  const hint = objectiveHint(objective, gameState, isVi);
                  const row = (
                    <>
                      <span className="mission-check" aria-hidden="true">{achieved && <Check size={12} strokeWidth={3} />}</span>
                      <span className="mission-objective-text"><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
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
                  <MapPin size={15} aria-hidden="true" /> {isVi ? 'Đánh dấu trên bàn cờ' : 'Highlight on Board'}
                </button>
              )}
              <p className="mission-tracker-payout">{isVi ? 'Thưởng tự động khi hoàn thành.' : 'Reward automatically credited upon completion.'}</p>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
