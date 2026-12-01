import { BOARD_TILES, HOLD_TILE_INDEX, STORM_DRIFT_STEPS } from '@one-monopoly/shared';
import type { GameEvent } from '@one-monopoly/shared';
import { TILE_CENTER_PERCENT } from './boardCoordinates.js';

export const DICE_ROLL_MS = 550;
const TILE_MS = 280;
const TURN_MS = 165;
const tileCount = BOARD_TILES.length;

export interface Pose {
  tile: number;
  heading: number;
}

export interface TravelFrame extends Pose {
  duration: number;
  gliding?: boolean;
  pauseForCard?: boolean;
}

export function forwardHeading(tile: number): number {
  // Tile zero is at the bottom left. The route runs up, right, down, then left.
  return [270, 0, 90, 180][Math.floor(tile / 8)];
}

export function restingPose(tile: number): Pose {
  return { tile, heading: forwardHeading(tile) };
}

export function buildTravelFrames(start: Pose, playerId: string, events: GameEvent[], directSailing = false): TravelFrame[] {
  const frames: TravelFrame[] = [];
  let pose = start;
  let steps: number | undefined;
  let isCanalCruise = false;
  const add = (frame: TravelFrame) => {
    frames.push(frame);
    pose = frame;
  };

  for (const event of events) {
    if (!('playerId' in event) || event.playerId !== playerId) continue;
    switch (event.type) {
      case 'DICE_ROLLED':
        steps = event.dice[0] + event.dice[1];
        add({ ...pose, duration: DICE_ROLL_MS, gliding: false });
        break;
      case 'CARD_DRAWN':
        if (event.card.effect.type !== 'STORM_CHOICE') {
          add({ ...pose, duration: 0, gliding: false, pauseForCard: true });
        }
        if (event.card.effect.type === 'MOVE_STEPS') {
          steps = event.card.effect.steps;
        } else if (event.card.effect.type === 'MOVE_TO' && event.card.effect.targetTile !== undefined) {
          const target = event.card.effect.targetTile;
          const forward = (target - pose.tile + tileCount) % tileCount;
          steps = forward > 0 ? forward : undefined;
        } else {
          steps = undefined;
        }
        break;
      case 'STORM_RESOLVED':
        steps = event.choice === 'DRIFT' ? STORM_DRIFT_STEPS : undefined;
        break;
      case 'CANAL_TRANSITED':
        if (event.choice === 'TRANSIT' && event.from !== event.to) {
          steps = (event.to - event.from + tileCount) % tileCount;
          isCanalCruise = true;
        }
        break;
      case 'SENT_TO_HOLD':
        if (pose.tile !== HOLD_TILE_INDEX) {
          const from = TILE_CENTER_PERCENT[pose.tile];
          const to = TILE_CENTER_PERCENT[HOLD_TILE_INDEX];
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const heading = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
          if (pose.heading !== heading) add({ tile: pose.tile, heading, duration: TURN_MS });
          add({
            tile: HOLD_TILE_INDEX,
            heading,
            duration: Math.round(420 + Math.hypot(dx, dy) * 4.5),
            gliding: true,
          });
          add({ ...restingPose(HOLD_TILE_INDEX), duration: TURN_MS });
        }
        break;
      case 'SHIP_STEPPED': {
        if (directSailing && pose.tile === event.from && event.from !== event.to) {
          const from = TILE_CENTER_PERCENT[event.from], to = TILE_CENTER_PERCENT[event.to];
          const dx = to.x - from.x, dy = to.y - from.y;
          const heading = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
          if (pose.heading !== heading) add({ tile: pose.tile, heading, duration: TURN_MS });
          add({ tile: event.to, heading, duration: Math.round(400 + Math.hypot(dx, dy) * 5), gliding: true });
          break;
        }
        // A destination card, or an update with no matching route, is an immediate relocation.
        if (steps === undefined || pose.tile !== event.from ||
            (event.from + steps + tileCount) % tileCount !== event.to) {
          add({ ...restingPose(event.to), duration: 0 });
          break;
        }
        const direction = Math.sign(steps);
        const tileDuration = isCanalCruise ? 90 : TILE_MS;
        const turnDuration = isCanalCruise ? 60 : TURN_MS;
        for (let i = 0; i < Math.abs(steps); i++) {
          const next = (pose.tile + direction + tileCount) % tileCount;
          const heading = direction > 0 ? forwardHeading(pose.tile) : (forwardHeading(next) + 180) % 360;
          if (pose.heading !== heading) add({ tile: pose.tile, heading, duration: turnDuration });
          add({ tile: next, heading, duration: tileDuration, gliding: true });
        }
        steps = undefined;
        isCanalCruise = false;
        break;
      }
    }
  }
  return frames;
}
