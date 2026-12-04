import React from 'react';
import { FLEET_SPEC, type EnemyShipSummary, type PlacedShip, type ShipNames } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

interface FleetStatusBarProps {
  shipNames?: ShipNames;
  items: ReadonlyArray<Pick<PlacedShip | EnemyShipSummary, 'id' | 'length' | 'isSunk'>>;
}

export const FleetStatusBar: React.FC<FleetStatusBarProps> = ({ items, shipNames }) => {
  const { pick, shipName } = useBattleshipText(shipNames);
  return (
    <ul className="naval-status-list">
      {FLEET_SPEC.map((spec) => {
        const ship = items.find((s) => s.id === spec.id);
        if (!ship) return null;
        return (
          <li className={ship.isSunk ? 'is-sunk' : ''} key={ship.id}>
            <span>
              <strong>{shipName(ship.id)}</strong>
              <span
                className="naval-cell-strip"
                aria-label={pick({
                  en: `${ship.length} cells`,
                  vi: `${ship.length} ô`,
                  ko: `${ship.length}칸`,
                  zh: `${ship.length} 格`,
                })}
              >
                {Array.from({ length: ship.length }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </span>
            <span className="naval-vessel-condition">
              <i />
              {ship.isSunk
                ? pick({ en: 'Sunk', vi: 'Đã chìm', ko: '침몰', zh: '已沉没' })
                : pick({ en: 'Afloat', vi: 'Còn nổi', ko: '항해 중', zh: '浮航中' })}
            </span>
          </li>
        );
      })}
    </ul>
  );
};
