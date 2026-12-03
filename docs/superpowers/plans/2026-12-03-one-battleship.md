# ONE Battleship & Multi-Game Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Game Hub landing page (`/`) and a complete, independent 2D MVP of **ONE Battleship** (PvP 2-player + Bot AI, 10×10 grid, ONE maritime theme) into the existing monorepo without modifying Monopoly's game logic.

**Architecture:** Use a plugin/registry pattern across all three layers: a dedicated `@one-games/battleship-shared` package for the pure state machine and hidden-state projection, a dedicated `/battleship` Socket.IO namespace under `packages/server/src/battleship/`, and a `GAME_REGISTRY` + `React.lazy()` shell in `packages/client/src/App.tsx` routing `/` to the Game Hub and `/monopoly` / `/battleship` to isolated game modules.

**Tech Stack:** TypeScript 5.7 (ES2022 / NodeNext), Node.js `node:test` + `tsx`, Fastify 5, Socket.IO 4.8, React 18, Vite 6, Tailwind CSS 3, Lucide React.

**Spec:** [2026-12-03-one-battleship-design.md](file:///Users/thien.buix/Documents/Games/Monopoly/docs/superpowers/specs/2026-12-03-one-battleship-design.md)

## Global Constraints

- **Zero cross-game `if/else`:** Monopoly and Battleship must not share `GameState`, `GameAction`, `RoomManager`, or Socket.IO event handlers.
- **Server-authoritative hidden state:** Never send coordinates of un-sunk opponent ships to the opponent client during `PLACEMENT` or `BATTLE`; reveal all ships only in `GAME_OVER`.
- **Parameterized grid:** Engine accepts `gridSize` (`default = 10`, valid `8..15`); MVP UI locks `gridSize = 10`.
- **Renderer separation:** All board UI goes through `BattleshipBoardProps` so a 3D renderer can be swapped in later without touching engine, socket, or app state.
- **Backward compatibility:** Visiting `/?watch=<ROOM_ID>` must redirect to `/monopoly?watch=<ROOM_ID>` and keep Monopoly's spectator flow working.
- **Test runner:** Use `node --test --import tsx` for TypeScript shared/client tests and `node --test` on compiled `.mjs`/`.js` for server tests, matching existing workspace scripts.

## Review Focus

- **Repeated shot on already-fired cell:** Firing at a `(row, col)` that already exists in `incomingShots` must return an error without advancing `turnNumber` or changing `activePlayerIndex`.
- **Adjacent ships vs overlapping ships:** Placing two ships on orthogonally adjacent cells must succeed (`validateFleetPlacement` returns valid), while sharing any single cell or extending past `gridSize - 1` must fail.
- **Disconnect during `BATTLE` with `turnTimeSeconds === 0`:** Dropping socket connection starts a 60s grace timer and auto-forfeits (`SURRENDER`) if not reconnected; clicking explicit Leave (`room:leave`) surrenders immediately and clears `one_battleship_session`.
- **Hidden-state leak check:** `projectStateForPlayer(state, viewerId)` must strip all opponent ships where `isSunk === false` during `PLACEMENT` and `BATTLE`, while still including `enemyFleetSummary` (id, length, isSunk).
- **Mutual rematch consent in PvP vs instant rematch vs Bot:** In PvP `GAME_OVER`, one player clicking `game:rematch` records their vote in `rematchVotes` without resetting; the second player's vote resets to `PLACEMENT`. Against a Bot, one click resets immediately.

---

### Task 1: Workspace & Build/Deploy Scaffolding for `@one-games/battleship-shared`

**Files:**
- Create: `packages/battleship-shared/package.json`
- Create: `packages/battleship-shared/tsconfig.json`
- Create: `packages/battleship-shared/src/index.ts`
- Modify: `package.json`
- Modify: `packages/server/package.json`
- Modify: `packages/server/tsconfig.json`
- Modify: `packages/client/package.json`
- Modify: `Dockerfile`
- Modify: `vercel.json`

**Interfaces:**
- Produces: Workspace package `@one-games/battleship-shared` resolvable by `@one-monopoly/server` and `@one-monopoly/client`.

- [ ] **Step 1: Create `packages/battleship-shared/package.json` and `tsconfig.json`**

Mirror `packages/shared/package.json` and `packages/shared/tsconfig.json`, using `"name": "@one-games/battleship-shared"`, `"type": "module"`, `"main": "./dist/index.js"`, `"types": "./dist/index.d.ts"`, and scripts `"build": "tsc --build --force"`, `"test": "node --test --import tsx tests/**/*.test.ts"`.

- [ ] **Step 2: Create placeholder `packages/battleship-shared/src/index.ts`**

Export `export const BATTLESHIP_PACKAGE_VERSION = '1.0.0';` so initial workspace resolution compiles.

- [ ] **Step 3: Wire `@one-games/battleship-shared` into root, server, client, Dockerfile, and vercel.json**

- Root `package.json`: add `"build:battleship-shared": "npm run build --workspace=@one-games/battleship-shared"`, `"test:battleship-shared": "npm test --workspace=@one-games/battleship-shared"`, and update `"build"` to run `build:shared && build:battleship-shared && build:server && build:client`.
- `packages/server/package.json` & `packages/client/package.json`: add `"@one-games/battleship-shared": "*"` under `dependencies`.
- `packages/server/tsconfig.json`: add `{ "path": "../battleship-shared" }` to `references`.
- `Dockerfile`: copy `packages/battleship-shared/package.json`, `packages/battleship-shared/` source in builder, and `packages/battleship-shared/dist` in runner alongside `packages/shared`.
- `vercel.json`: update `buildCommand` to `"npm run build:shared && npm run build:battleship-shared && npm run build:client"`.

- [ ] **Step 4: Install workspace links and verify build**

Run: `npm install && npm run build:battleship-shared`
Expected: Exit code 0, `packages/battleship-shared/dist/index.js` created.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json Dockerfile vercel.json packages/battleship-shared packages/server/package.json packages/server/tsconfig.json packages/client/package.json
git commit -m "chore: scaffold @one-games/battleship-shared workspace"
```

---

### Task 2: Battleship Domain Types, Fleet Spec & Placement Validator

**Files:**
- Create: `packages/battleship-shared/src/types.ts`
- Create: `packages/battleship-shared/src/placement.ts`
- Modify: `packages/battleship-shared/src/index.ts`
- Test: `packages/battleship-shared/tests/placement.test.ts`

**Interfaces:**
- Produces:
  - `FLEET_SPEC: readonly ShipSpec[]`, `DEFAULT_GRID_SIZE = 10`
  - Types: `ShipId`, `Orientation`, `Coord`, `ShipSpec`, `PlacedShip`, `ShotOutcome`, `ShotRecord`, `BattleshipSettings`, `BattleshipPhase`, `BattleshipPlayerState`, `BattleshipState`, `EnemyShipSummary`, `ProjectedBattleshipPlayerState`, `ProjectedBattleshipState`, `BattleshipAction`, `BattleshipEvent`, `DispatchResult`
  - `getShipCells(origin: Coord, length: number, orientation: Orientation): Coord[]`
  - `validateFleetPlacement(ships: ReadonlyArray<{ id: ShipId; origin: Coord; orientation: Orientation }>, gridSize?: number, fleetSpec?: readonly ShipSpec[]): { valid: true; ships: PlacedShip[] } | { valid: false; error: string }`
  - `generateRandomFleet(gridSize?: number, fleetSpec?: readonly ShipSpec[], rng?: () => number): PlacedShip[]`

- [ ] **Step 1: Write failing tests in `packages/battleship-shared/tests/placement.test.ts`**

Test cases:
- `accepts valid 5-ship fleet including orthogonally adjacent ships`
- `rejects missing or duplicate ship id`
- `rejects ship extending outside 10x10 bounds`
- `rejects overlapping ships`
- `generateRandomFleet produces 100 valid non-overlapping fleets`

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:battleship-shared`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `packages/battleship-shared/src/types.ts`**

Define `FLEET_SPEC` with the 5 ONE ships (`ONE_INNOVATION` len 5, `ONE_APUS` len 4, `FEEDER_VESSEL` len 3, `BUNKER_BARGE` len 3, `PILOT_BOAT` len 2), all state/action/event/projection types matching Spec Section 4.

- [ ] **Step 4: Implement `packages/battleship-shared/src/placement.ts` and export from `src/index.ts`**

Implement `getShipCells`, `validateFleetPlacement`, and `generateRandomFleet` (with deterministic fallback scan if random sampling collides).

- [ ] **Step 5: Run tests to verify pass**

Run: `npm run test:battleship-shared`
Expected: PASS (5 tests).

- [ ] **Step 6: Commit**

```bash
git add packages/battleship-shared/src packages/battleship-shared/tests/placement.test.ts
git commit -m "feat(battleship-shared): add domain types, ONE fleet spec, and placement validator"
```

---

### Task 3: Pure State Machine Engine & Hidden-State Projection

**Files:**
- Create: `packages/battleship-shared/src/engine.ts`
- Create: `packages/battleship-shared/src/projection.ts`
- Modify: `packages/battleship-shared/src/index.ts`
- Test: `packages/battleship-shared/tests/engine.test.ts`
- Test: `packages/battleship-shared/tests/projection.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `placement.ts`
- Produces:
  - `DEFAULT_BATTLESHIP_SETTINGS: BattleshipSettings`
  - `createInitialState(players: [{ id: string; name: string; isBot: boolean }, { id: string; name: string; isBot: boolean }], settings?: Partial<BattleshipSettings>, startingPlayerIndex?: 0 | 1): BattleshipState`
  - `dispatch(state: BattleshipState, action: BattleshipAction): { state: BattleshipState; events: BattleshipEvent[] }` (throws or returns `{ error }`? Choose throwing `Error` with clear message, matching `OneMonopolyEngine` or returning `{ ok: true, state, events } | { ok: false, error: string }` — let's use `{ ok: true; state: BattleshipState; events: BattleshipEvent[] } | { ok: false; error: string }` so callers don't need try/catch for validation errors).
  - `projectStateForPlayer(state: BattleshipState, viewerId: string): ProjectedBattleshipState`

- [ ] **Step 1: Write failing tests in `engine.test.ts` and `projection.test.ts`**

In `engine.test.ts`:
- `transitions from PLACEMENT to BATTLE when both players place valid fleets`
- `rejects FIRE_SHOT from non-active player or during PLACEMENT`
- `switches turn on miss and keeps turn on hit when bonusTurnOnHit is true`
- `switches turn on hit when bonusTurnOnHit is false`
- `rejects firing twice at the same coordinate without changing turn`
- `marks ship sunk when all cells hit and ends game with ALL_SHIPS_SUNK when last ship sinks`
- `ends game with SURRENDER when active or non-active player surrenders`

In `projection.test.ts`:
- `hides un-sunk enemy ships during PLACEMENT and BATTLE while keeping enemyFleetSummary`
- `reveals sunk enemy ships during BATTLE and all enemy ships during GAME_OVER`

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test:battleship-shared`
Expected: FAIL.

- [ ] **Step 3: Implement `engine.ts` and `projection.ts` and export from `index.ts`**

- `dispatch` handles `PLACE_FLEET`, `FIRE_SHOT`, `SURRENDER` purely/immutably.
- `projectStateForPlayer` maps `players` so `viewerId` sees full `ships`, while opponent's `ships` is filtered to `ship.isSunk` (unless `state.phase === 'GAME_OVER'`), and attaches `enemyFleetSummary` on the opponent object.

- [ ] **Step 4: Run tests and build**

Run: `npm run test:battleship-shared && npm run build:battleship-shared`
Expected: PASS and build succeeds.

- [ ] **Step 5: Commit**

```bash
git add packages/battleship-shared
git commit -m "feat(battleship-shared): implement pure state machine engine and hidden-state projection"
```

---

### Task 4: Battleship Server Bot AI (`cadet` & `captain`)

**Files:**
- Create: `packages/server/src/battleship/bot.ts`
- Test: `packages/server/tests/battleshipBot.test.mjs`

**Interfaces:**
- Consumes: `ProjectedBattleshipState` (or `BattleshipState` — **important:** pass `projectStateForPlayer(state, botId)` so the Bot mathematically cannot cheat!)
- Produces:
  - `export type BotDifficulty = 'cadet' | 'captain';`
  - `chooseBotShot(view: ProjectedBattleshipState, botId: string, difficulty: BotDifficulty, rng?: () => number): Coord`

- [ ] **Step 1: Write failing tests in `packages/server/tests/battleshipBot.test.mjs`**

Test cases:
- `never picks an already-fired cell`
- `captain targets along the line when two adjacent hits belong to an un-sunk ship`
- `captain finishes a full 10x10 game against a random fleet in under 75 shots on average` (deterministic seeded/fixed test verifying valid coordinates until all sunk).

- [ ] **Step 2: Run test to verify failure**

Run: `npm test --workspace=@one-monopoly/server -- tests/battleshipBot.test.mjs` (or `node --test packages/server/tests/battleshipBot.test.mjs` after build)
Expected: FAIL.

- [ ] **Step 3: Implement `packages/server/src/battleship/bot.ts`**

- Identify opponent's `incomingShots` and un-sunk `enemyFleetSummary` lengths.
- Determine "active hit cells": cells with `outcome === 'hit'` that are not part of any already-sunk ship (`ships` in `ProjectedBattleshipState` contains all sunk enemy ships, so we can subtract their cells via `getShipCells`!).
- **Cadet**: if active hit cells exist, pick a random un-shot orthogonal neighbor; otherwise random un-shot cell.
- **Captain**:
  - Target mode (when active hit cells exist): if ≥2 active hits share a row or column, prioritize un-shot cells extending that line; otherwise score orthogonal neighbors by how many un-sunk ship lengths fit through them.
  - Hunt mode: build `gridSize × gridSize` probability heatmap by summing valid placements of all remaining un-sunk ship lengths that don't overlap `miss` or sunk cells; pick max score with random tie-break.

- [ ] **Step 4: Build server and run bot tests**

Run: `npm run build:server && node --test packages/server/tests/battleshipBot.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/battleship/bot.ts packages/server/tests/battleshipBot.test.mjs
git commit -m "feat(server): add Battleship Cadet and Captain bot AI"
```

---

### Task 5: Battleship Server RoomManager, TurnTimer & `/battleship` Socket Namespace

**Files:**
- Create: `packages/server/src/battleship/turnTimer.ts`
- Create: `packages/server/src/battleship/roomManager.ts`
- Create: `packages/server/src/battleship/socketNamespace.ts`
- Modify: `packages/server/src/server.ts`
- Test: `packages/server/tests/battleshipSocket.test.mjs`

**Interfaces:**
- Consumes: `@one-games/battleship-shared`, `bot.ts`
- Produces:
  - `registerBattleshipSocket(io: Server): { namespace: Namespace; roomManager: BattleshipRoomManager }`
  - Mounted in `packages/server/src/server.ts` right after `setupSocketServer(app.server)`.

- [ ] **Step 1: Write failing integration tests in `packages/server/tests/battleshipSocket.test.mjs`**

Using `http.createServer` + `setupSocketServer` + `registerBattleshipSocket` + `socket.io-client` connecting to `/battleship`:
- `creates room, joins second player, places fleets, and ensures enemy un-sunk ships are absent from game:init and game:update`
- `supports reconnect via sessionToken`
- `handles explicit room:leave mid-game as immediate SURRENDER`
- `handles PvP mutual rematch votes vs instant bot rematch`
- `plays a full game against a Captain bot to GAME_OVER`

- [ ] **Step 2: Run test to verify failure**

Run: `npm run build:server && node --test packages/server/tests/battleshipSocket.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement `turnTimer.ts`, `roomManager.ts`, and `socketNamespace.ts`**

Key behaviors from Spec Section 5:
- 6-character alphanumeric room codes (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
- `room:create`, `room:join` (new or reconnect via `sessionToken`), `room:leave` (explicit mid-game leave triggers `SURRENDER`), `room:update_settings`, `room:add_bot`, `room:remove_bot`, `room:start`, `game:place_fleet`, `game:fire`, `game:surrender`, `game:rematch` (Bot = instant, PvP = `rematchVotes` mutual consent), `game:reaction`.
- Placement timeout auto-places via `generateRandomFleet`; turn timeout auto-fires a random un-shot cell.
- Disconnect grace timer: when `turnTimeSeconds === 0` and a human disconnects during `PLACEMENT` or `BATTLE`, start a 60s timer (`DISCONNECT_GRACE_MS = 60_000`) that auto-surrenders if they don't reconnect; cancel on reconnect.
- Room cleanup after 5 minutes when all human players are gone/offline.
- Wire `registerBattleshipSocket(io)` in `packages/server/src/server.ts`.

- [ ] **Step 4: Build server and run integration tests**

Run: `npm run build:server && node --test packages/server/tests/battleshipSocket.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/server.ts packages/server/src/battleship packages/server/tests/battleshipSocket.test.mjs
git commit -m "feat(server): add /battleship Socket.IO namespace, room manager, and tests"
```

---

### Task 6: Client Game Hub Shell & Registry

**Files:**
- Move/Modify: `packages/client/src/App.tsx` → `packages/client/src/games/monopoly/MonopolyApp.tsx`
- Create: `packages/client/src/registry.ts`
- Create: `packages/client/src/components/GameHub.tsx`
- Create: `packages/client/src/App.tsx` (new thin shell)
- Create: `packages/client/src/games/battleship/BattleshipApp.tsx` (minimal placeholder for lazy route until Task 8)
- Test: `packages/client/tests/gameHubRouting.test.ts`

**Interfaces:**
- Produces:
  - `resolveAppRoute(pathname: string, search: string): { kind: 'hub' } | { kind: 'redirect'; to: string } | { kind: 'game'; gameId: string }`
  - `GAME_REGISTRY`: array of `{ id, path, title, subtitle, meta, badge, Component: lazy(...) }`

- [ ] **Step 1: Write failing tests in `packages/client/tests/gameHubRouting.test.ts`**

Test `resolveAppRoute`:
- `resolveAppRoute('/', '')` → `{ kind: 'hub' }`
- `resolveAppRoute('/', '?watch=ABC123')` → `{ kind: 'redirect', to: '/monopoly?watch=ABC123' }`
- `resolveAppRoute('/monopoly', '?watch=ABC123')` → `{ kind: 'game', gameId: 'monopoly' }`
- `resolveAppRoute('/battleship', '?room=XYZ789')` → `{ kind: 'game', gameId: 'battleship' }`
- `resolveAppRoute('/unknown', '')` → `{ kind: 'hub' }`

- [ ] **Step 2: Run test to verify failure**

Run: `npm test --workspace=@one-monopoly/client -- tests/gameHubRouting.test.ts`
Expected: FAIL.

- [ ] **Step 3: Move `App.tsx` to `src/games/monopoly/MonopolyApp.tsx` and build Hub shell**

- Copy `App.tsx` to `src/games/monopoly/MonopolyApp.tsx`, update its relative imports (`./hooks/...` → `../../hooks/...`, `./components/...` → `../../components/...`, `./i18n/...` → `../../i18n/...`, `./utils/...` → `../../utils/...`), and accept optional `{ onBackToHub?: () => void }` to show a subtle "← Games" button in Monopoly's Lobby/Header without touching Monopoly game logic.
- Create `src/registry.ts` with `resolveAppRoute` and `GAME_REGISTRY` (`monopoly` & `battleship`).
- Create `src/components/GameHub.tsx` (ONE maritime theme, `LanguageToggle`, cards for ONE Monopoly & ONE Battleship).
- Create placeholder `src/games/battleship/BattleshipApp.tsx` and new `src/App.tsx` using `Suspense` + `React.lazy`.

- [ ] **Step 4: Run client tests and client build**

Run: `npm test --workspace=@one-monopoly/client && npm run build:client`
Expected: All client tests PASS and Vite builds separate lazy chunks for Monopoly and Battleship.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src packages/client/tests/gameHubRouting.test.ts
git commit -m "feat(client): add Game Hub shell, registry routing, and lazy-loaded game modules"
```

---

### Task 7: Battleship Client Socket Hook, i18n & Sound

**Files:**
- Create: `packages/client/src/games/battleship/hooks/useBattleshipSocket.ts`
- Create: `packages/client/src/games/battleship/i18n/battleshipTranslations.ts`
- Create: `packages/client/src/games/battleship/utils/sound.ts`

**Interfaces:**
- Consumes: `@one-games/battleship-shared`, `useI18n()`
- Produces:
  - `useBattleshipSocket()` returning room state, `gameState: ProjectedBattleshipState | null`, `myPlayerId`, `turnTimer`, `reactions`, `errorMsg`, `isConnected`, and actions (`createRoom`, `joinRoom`, `leaveRoom`, `updateSettings`, `addBot`, `removeBot`, `startGame`, `placeFleet`, `fireShot`, `surrender`, `requestRematch`, `sendReaction`, `clearError`).
  - `useBattleshipText()` hook returning localized strings (`en | vi | ko | zh`).
  - `battleshipSound` (`playPlace`, `playMiss`, `playHit`, `playSunk`, `playWin`, `playLose`, `isMuted`, `toggleMute`).

- [ ] **Step 1: Implement `battleshipTranslations.ts` (`en`, `vi`, `ko`, `zh`)**

Cover Lobby, Settings, 5 ONE Ship names, Placement instructions, Battle HUD, Opponent disconnect status, Game Over stats, and Rematch vote states.

- [ ] **Step 2: Implement `utils/sound.ts`**

Lightweight Web Audio API synthesizer with mute toggle persisted in `localStorage` (`one_battleship_muted`).

- [ ] **Step 3: Implement `hooks/useBattleshipSocket.ts`**

- Connect `io('/battleship', { autoConnect: true })`.
- Persist `{ roomId, sessionToken, playerName }` under `one_battleship_session` in `localStorage`.
- On `connect`: auto-reconnect if `one_battleship_session` exists; otherwise expose `initialRoomCode` from `?room=` query param.
- `leaveRoom()` emits `room:leave`, clears `one_battleship_session`, and resets local room/game state cleanly (no full page reload needed).

- [ ] **Step 4: Type-check client**

Run: `npm run build:client`
Expected: PASS with 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/games/battleship
git commit -m "feat(client): add Battleship socket hook, i18n dictionary, and Web Audio sound"
```

---

### Task 8: Battleship Client UI Components (MVP 2D) & `BattleshipApp.tsx`

**Files:**
- Create: `packages/client/src/games/battleship/components/BattleshipBoardProps.ts`
- Create: `packages/client/src/games/battleship/components/ShipSvg.tsx`
- Create: `packages/client/src/games/battleship/components/BattleshipBoard2D.tsx`
- Create: `packages/client/src/games/battleship/components/BattleshipLobby.tsx`
- Create: `packages/client/src/games/battleship/components/FleetPlacementPanel.tsx`
- Create: `packages/client/src/games/battleship/components/FleetStatusBar.tsx`
- Create: `packages/client/src/games/battleship/components/BattleHud.tsx`
- Create: `packages/client/src/games/battleship/components/BattleshipGameOverModal.tsx`
- Create: `packages/client/src/games/battleship/battleship.css`
- Modify: `packages/client/src/games/battleship/BattleshipApp.tsx`

**Interfaces:**
- Consumes: `useBattleshipSocket`, `useBattleshipText`, `battleshipSound`, `@one-games/battleship-shared`
- Produces: Complete playable `BattleshipApp` at `/battleship`.

- [ ] **Step 1: Define `BattleshipBoardProps.ts` and `ShipSvg.tsx`**

Define the renderer-agnostic `BattleshipBoardProps` interface from Spec Section 6.1 and crisp top-down SVG silhouettes for the 5 ONE vessels (`ONE_INNOVATION`, `ONE_APUS`, `FEEDER_VESSEL`, `BUNKER_BARGE`, `PILOT_BOAT`) with ONE Magenta `#E1007A` accents.

- [ ] **Step 2: Implement `BattleshipBoard2D.tsx` and `battleship.css`**

Render 10×10 CSS Grid with `A–J` columns and `1–10` rows, nautical chart styling, ship overlays, placement validity preview (green/red), miss splash markers, hit fire/pulse markers, and sunk ship state.

- [ ] **Step 3: Implement `BattleshipLobby.tsx`**

Include:
- Captain name input
- Quick "Play vs Bot" (`Cadet` / `Captain` selector) and "Create PvP Room"
- Join by 6-char room code (auto-filled from `?room=`)
- Waiting room: room code + copy invite link + QR code via `/api/network-info` (matching Monopoly's LAN QR pattern), 2 player slots, settings (`bonusTurnOnHit`, `turnTimeSeconds`), Add/Remove Bot, Start Battle, Back to Game Hub.

- [ ] **Step 4: Implement `FleetPlacementPanel.tsx`, `FleetStatusBar.tsx`, `BattleHud.tsx`, `BattleshipGameOverModal.tsx`, and `BattleshipApp.tsx`**

- Placement: ship selector, `R` key + button rotation, Randomize, Clear, Confirm Ready, placement timer.
- Battle: Desktop side-by-side grids; Mobile auto-switching tabs (`Enemy Chart` on own turn, switches to `Own Fleet` ~800ms after opponent fires); turn banner + timer; opponent offline indicator; quick emoji reactions; Surrender with confirmation; Back to Hub with confirmation.
- Game Over: Winner banner, accuracy/shots stats, mutual rematch vote indicator (`1/2` waiting vs instant vs Bot), Back to Hub.

- [ ] **Step 5: Build client and verify**

Run: `npm run build:client`
Expected: PASS with 0 TypeScript or Vite build errors.

- [ ] **Step 6: Commit**

```bash
git add packages/client/src/games/battleship
git commit -m "feat(client): implement ONE Battleship 2D MVP UI"
```

---

### Task 9: Full Workspace Verification & Smoke Test

**Files:**
- No code changes expected (fix any issues discovered during verification).

- [ ] **Step 1: Build entire workspace**

Run: `npm run build`
Expected: `build:shared`, `build:battleship-shared`, `build:server`, `build:client` all exit 0.

- [ ] **Step 2: Run all test suites across all 4 packages**

Run:
- `npm run test:shared`
- `npm run test:battleship-shared`
- `npm test --workspace=@one-monopoly/server`
- `npm test --workspace=@one-monopoly/client`

Expected: 100% pass, 0 regressions in Monopoly tests.

- [ ] **Step 3: End-to-end browser smoke test**

Start server (`npm run dev:server`) and verify in browser:
1. `/` loads Game Hub with both ONE Monopoly and ONE Battleship cards.
2. `/?watch=TEST01` redirects cleanly to `/monopoly?watch=TEST01`.
3. `/battleship` Solo vs Captain Bot plays through Lobby → Placement (including `R` rotate & Random) → Battle → Game Over → Rematch.
4. `/battleship` PvP across two browser tabs verifies hidden enemy ships, live turn updates, and mutual rematch.

---

## Self-Review

1. **Spec coverage check:**
   - Monorepo & Registry pattern (0 `if/else`): Covered in Tasks 1, 5, 6.
   - `Dockerfile` & `vercel.json` updates: Covered in Task 1.
   - `/?watch=` backward compatibility & `/battleship?room=` invite link: Covered in Tasks 6, 7, 8.
   - ONE 5-ship fleet, parameterized `gridSize`, `bonusTurnOnHit`, `turnTimeSeconds`, `placementTimeSeconds`: Covered in Tasks 2, 3, 5, 8.
   - Hidden-state projection `projectStateForPlayer`: Covered in Task 3 & verified in Task 5.
   - Cadet & Captain Bot AI: Covered in Task 4.
   - `room:leave` vs `disconnect` 60s grace period when `turnTimeSeconds === 0`: Covered in Task 5.
   - Mutual rematch in PvP vs instant rematch vs Bot: Covered in Tasks 5, 8.
   - `BattleshipBoardProps` abstraction for future 3D + 2D MVP + mobile auto-tab + i18n + sound: Covered in Tasks 7, 8.
2. **Type consistency:** `ProjectedBattleshipState`, `BattleshipBoardProps`, `BotDifficulty` (`'cadet' | 'captain'`), and `resolveAppRoute` signatures match across tasks.
3. **Review Focus coverage:** Every item in Review Focus has an explicit test in Tasks 2, 3, or 5.
