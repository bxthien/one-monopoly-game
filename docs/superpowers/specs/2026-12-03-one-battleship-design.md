# ONE Battleship & Multi-Game Hub — Tài liệu Thiết kế (MVP 2D)

**Ngày:** 2026-12-03  
**Phạm vi:** Thêm trang chủ chọn game (**Game Hub**) và game **ONE Battleship (Hải Chiến ONE)** ở mức MVP 2D vào monorepo hiện tại, hoàn toàn độc lập với **ONE Monopoly**.

---

## 1. Mục tiêu & Lý do (Intent & Why)

Project hiện tại là một web game multiplayer realtime (**ONE Monopoly**) mang chủ đề hàng hải Ocean Network Express (ONE). Người dùng muốn mở rộng project thành một **cổng game hàng hải chung** để chơi cùng bạn bè/đồng nghiệp qua 1 đường link và 1 hạ tầng deploy duy nhất, bắt đầu bằng việc thêm game **ONE Battleship**.

### Mục tiêu (Goals)
- **Trang chủ chọn game (`/`)**: Cho phép người chơi chọn giữa **ONE Monopoly** và **ONE Battleship**, sẵn sàng mở rộng cho game thứ 3, thứ 4.
- **Độc lập tuyệt đối giữa các game**: Không dùng `if/else` phân nhánh theo tên game trong `RoomManager`, engine hay UI; thêm Battleship không đụng vào logic nội bộ của Monopoly.
- **ONE Battleship MVP (2D)**:
  - Chủ đề hàng hải ONE (bảng màu ONE Magenta `#E1007A` kết hợp hải đồ sáng/hiện đại).
  - Bàn cờ 10×10 (thiết kế engine tham số hóa `gridSize` để mở rộng kích thước lưới sau này).
  - Chơi được cả **PvP 2 người** (tạo phòng, mã phòng, QR LAN, reconnect, rematch) và **Đấu Bot** (2 độ khó).
  - **Server-Authoritative**: Tuyệt đối không gửi vị trí tàu chưa chìm của đối thủ về client đối phương.
  - Giao diện 2D sạch sẽ, tách lớp renderer riêng để nâng cấp lên **3D** ở giai đoạn sau mà không sửa logic.

### Không nằm trong phạm vi MVP (Non-Goals)
- Renderer 3D cho Battleship (sẽ làm ở giai đoạn tiếp theo).
- Kỹ năng đặc biệt (Radar 3×3, Salvo, Airstrike).
- UI chọn kích thước lưới khác 10×10 (MVP cố định 10×10, chỉ mở rộng ở engine).
- Chế độ khán giả (Spectator) cho Battleship.
- Lưu lịch sử trận đấu / bảng xếp hạng vào database (dữ liệu phòng vẫn lưu in-memory như Monopoly).

### Điều cần tránh (Anti-Goals)
- Không trộn state, action hoặc room logic của Battleship vào `packages/shared` hay `packages/server/src/roomManager.ts` của Monopoly.
- Không để người chơi mở DevTools/Network đọc được tọa độ tàu đối thủ.
- Không bắt người chơi Battleship phải tải bundle JS/3D nặng của Monopoly (và ngược lại).
- Không làm gãy các link chia sẻ cũ của Monopoly như `/?watch=<ROOM_ID>`.

---

## 2. Các hướng kiến trúc đã cân nhắc (Approaches)

### Hướng A — Shared riêng + Socket Namespace riêng + Game Hub Lazy-load *(Đã chọn)*
- Tạo workspace độc lập `packages/battleship-shared` (`@one-games/battleship-shared`) chứa pure state machine, types, bộ lọc che tàu địch và unit tests.
- Ở `packages/server`: tạo module độc lập `src/battleship/` tự đăng ký lên Socket.IO namespace `/battleship`. Monopoly giữ nguyên namespace `/` (không sửa logic).
- Ở `packages/client`: di chuyển `App.tsx` hiện tại sang `src/games/monopoly/MonopolyApp.tsx`, thêm `src/games/battleship/BattleshipApp.tsx` và `src/registry.ts`. Root `App.tsx` là Game Hub shell siêu nhẹ dùng `React.lazy()` theo `GAME_REGISTRY`.
- **Ưu điểm**: 0 `if/else` theo game, 0 regression cho Monopoly, tách bundle tự động qua lazy-load, giữ nguyên 1 Docker container & 1 Vercel project, tái sử dụng được `I18nProvider` và `soundEngine`.
- **Đánh đổi**: Dùng chung `package.json` ở `client` và `server`; restart server vẫn ảnh hưởng cả 2 game.

### Hướng B — Tách hẳn 2 Vite app & Server package riêng *(Loại)*
- Tạo `packages/battleship-client` (Vite app riêng) và `packages/battleship-server`, sau đó ghép thư mục `dist/` khi deploy.
- **Lý do loại**: `vercel.json` chỉ hỗ trợ 1 `outputDirectory`, phải viết script gộp build thủ công và khó tái sử dụng cấu hình Tailwind, `I18nProvider` cũng như `soundEngine` sẵn có.

---

## 3. Kiến trúc Đa Game & Game Hub (Plugin / Registry Pattern)

### 3.1. Cấu trúc Monorepo
```text
packages/
├── shared/                      # @one-monopoly/shared (giữ nguyên)
├── battleship-shared/           # @one-games/battleship-shared (MỚI - độc lập)
│   ├── src/
│   │   ├── types.ts             # Types, FleetConfig, Settings, State, Action, Event
│   │   ├── placement.ts         # Validate & generateRandomFleet
│   │   ├── engine.ts            # Pure State Machine: dispatch(state, action)
│   │   ├── projection.ts        # projectStateForPlayer (ẩn tàu đối thủ)
│   │   └── index.ts
│   ├── tests/                   # Unit tests (node:test + tsx)
│   ├── package.json
│   └── tsconfig.json
├── server/
│   └── src/
│       ├── server.ts            # Mount Fastify + gọi register từng game namespace
│       ├── roomManager.ts       # Monopoly (giữ nguyên)
│       ├── socketServer.ts      # Monopoly namespace '/' (giữ nguyên, trả về io)
│       └── battleship/          # MỚI - độc lập 100%
│           ├── roomManager.ts   # Quản lý phòng 2 người, reconnect, rematch, cleanup
│           ├── turnTimer.ts     # Đếm ngược placement/turn + auto-action khi hết giờ
│           ├── bot.ts           # Bot AI (Cadet & Captain)
│           └── socketNamespace.ts # registerBattleshipSocket(io) trên '/battleship'
└── client/
    └── src/
        ├── App.tsx              # Game Hub Shell (route '/' -> Hub, '/:game' -> lazy load)
        ├── registry.ts          # GAME_REGISTRY (khai báo metadata + lazy component)
        ├── components/GameHub.tsx # Trang chủ chọn game
        └── games/
            ├── monopoly/
            │   └── MonopolyApp.tsx # Chuyển từ App.tsx cũ (không đổi logic)
            └── battleship/      # MỚI - độc lập 100%
                ├── BattleshipApp.tsx
                ├── hooks/useBattleshipSocket.ts
                ├── i18n/        # Bộ dịch riêng (en, vi, ko, zh) đọc lang từ I18nProvider
                ├── utils/sound.ts
                └── components/
                    ├── BattleshipLobby.tsx
                    ├── BattleshipBoard2D.tsx   # Implement BattleshipBoardProps (MVP 2D)
                    ├── FleetPlacementPanel.tsx
                    ├── BattleHud.tsx
                    ├── FleetStatusBar.tsx
                    └── BattleshipGameOverModal.tsx
```

### 3.2. Cập nhật Build & Deploy
- **`package.json` (root)**: Thêm `build:battleship-shared` và `test:battleship-shared`; cập nhật `build` thành build cả `@one-monopoly/shared`, `@one-games/battleship-shared`, `server`, `client`.
- **`packages/server/package.json` & `packages/client/package.json`**: Thêm dependency `"@one-games/battleship-shared": "*"`.
- **`Dockerfile`**: Thêm `COPY packages/battleship-shared/package.json` và `COPY packages/battleship-shared/dist` tương tự `packages/shared`.
- **`vercel.json`**: Cập nhật `buildCommand` thành `npm run build:shared && npm run build:battleship-shared && npm run build:client`. SPA rewrite hiện tại đã tự hỗ trợ `/monopoly` và `/battleship`.

### 3.3. Trang chủ Chọn Game (Game Hub — Route `/`)
- **Routing**: Dùng History API nhẹ (`window.location.pathname` + `popstate`) dựa trên `GAME_REGISTRY`, không cần thêm thư viện router nặng.
- **Tương thích ngược (Backward Compatibility)**: Nếu URL là `/?watch=...` (link xem Monopoly cũ), shell tự động điều hướng sang `/monopoly?watch=...` ngay khi mount.
- **URL vào phòng nhanh Battleship**: `/battleship?room=<ROOM_ID>` tự điền mã phòng ở Lobby Battleship.
- **Bố cục trang chủ `/`**:
```text
+-------------------------------------------------------------------+
|  [ONE Logo] ONE Arcade / Maritime Games          [EN|VI|KO|ZH]    |
+-------------------------------------------------------------------+
|                    Chọn trò chơi để bắt đầu                       |
|                                                                   |
|  +---------------------------+   +---------------------------+    |
|  |  🚢 ONE Monopoly          |   |  ⚓ ONE Battleship        |    |
|  |  Cờ Tỷ Phú Hàng Hải       |   |  Hải Chiến Đội Tàu ONE    |    |
|  |  2–4 người • Classic/Logi |   |  1v1 PvP / Bot • 10×10 2D |    |
|  |  [  Vào chơi  ->  ]       |   |  [  Vào chơi  ->  ]       |    |
|  +---------------------------+   +---------------------------+    |
+-------------------------------------------------------------------+
```
- Trong mỗi game (Lobby & Header), có nút **← Chọn game khác** để quay lại `/` (nếu đang trong trận thì hiện xác nhận thoát phòng).

---

## 4. Thiết kế Domain & Pure State Machine (`packages/battleship-shared`)

### 4.1. Đội tàu ONE mặc định (5 tàu — 17 ô)
| `shipId` | Tên hiển thị | Độ dài | Vai trò trong đội tàu ONE |
|---|---|---:|---|
| `ONE_INNOVATION` | ONE Innovation | 5 | Siêu tàu container ULCV 24.000 TEU |
| `ONE_APUS` | ONE Apus | 4 | Tàu container tuyến chính (Mainline) |
| `FEEDER_VESSEL` | Feeder Vessel | 3 | Tàu trung chuyển tuyến nhánh |
| `BUNKER_BARGE` | Bunker Barge | 3 | Sà lan tiếp nhiên liệu xanh |
| `PILOT_BOAT` | Pilot Boat | 2 | Tàu hoa tiêu hộ tống |

`FLEET_SPEC` được định nghĩa dạng cấu hình (`readonly ShipSpec[]`) và `gridSize` là tham số của state (`default = 10`, hợp lệ `8..15`) để nâng cấp kích thước lưới hoặc đổi đội tàu sau này không cần sửa core engine.

### 4.2. Cài đặt ván đấu (`BattleshipSettings`)
- `gridSize`: `10` (mặc định & cố định ở UI MVP).
- `bonusTurnOnHit`: `boolean` (mặc định `true` — bắn trúng được bắn tiếp; `false` — luôn đổi lượt sau mỗi phát).
- `turnTimeSeconds`: `0 | 20 | 30 | 45` (mặc định `30`, `0` = không giới hạn).
- `placementTimeSeconds`: `0 | 60 | 90` (mặc định `60`).

### 4.3. Vòng đời State Machine (`BattleshipPhase`)
```text
PLACEMENT ──(cả 2 đã sẵn sàng / hết giờ)──► BATTLE ──(1 bên mất toàn bộ tàu / đầu hàng)──► GAME_OVER
```

### 4.4. Cấu trúc State cốt lõi
```ts
export type Orientation = 'H' | 'V';
export type BattleshipPhase = 'PLACEMENT' | 'BATTLE' | 'GAME_OVER';
export type ShotOutcome = 'miss' | 'hit' | 'sunk';

export interface Coord {
  row: number; // 0 .. gridSize - 1
  col: number; // 0 .. gridSize - 1
}

export interface PlacedShip {
  id: ShipId;
  length: number;
  origin: Coord;
  orientation: Orientation;
  hits: number; // số ô đã bị bắn trúng
  isSunk: boolean;
}

export interface ShotRecord {
  row: number;
  col: number;
  outcome: ShotOutcome;
  sunkShipId?: ShipId;
  turnNumber: number;
}

export interface BattleshipPlayerState {
  id: string;
  name: string;
  isBot: boolean;
  isPlacementReady: boolean;
  ships: PlacedShip[];          // Tàu của người chơi này
  incomingShots: ShotRecord[];  // Các phát bắn đối thủ đã bắn lên lưới người chơi này
  stats: {
    shotsFired: number;
    shotsHit: number;
  };
}

export interface BattleshipState {
  gridSize: number;
  phase: BattleshipPhase;
  settings: BattleshipSettings;
  players: [BattleshipPlayerState, BattleshipPlayerState];
  activePlayerIndex: 0 | 1;
  turnNumber: number;
  winnerId: string | null;
  winReason: 'ALL_SHIPS_SUNK' | 'SURRENDER' | null;
  lastShot?: {
    shooterId: string;
    targetId: string;
    row: number;
    col: number;
    outcome: ShotOutcome;
    sunkShipId?: ShipId;
  };
}
```

### 4.5. Quy tắc xếp tàu & bắn
- **Xếp tàu (`validateFleetPlacement`)**:
  - Đủ đúng 5 tàu theo `FLEET_SPEC`, không trùng `id`.
  - Mọi ô của tàu nằm trong `[0, gridSize - 1]`.
  - Không có 2 tàu nào chồng đè cùng 1 ô.
  - **Cho phép tàu đặt sát cạnh nhau** (luật Battleship cổ điển).
- **Bắn (`FIRE_SHOT`)**:
  - Chỉ hợp lệ khi `phase === 'BATTLE'` và `playerId === players[activePlayerIndex].id`.
  - Tọa độ hợp lệ và chưa từng bị bắn trước đó (bắn trùng ô trả về lỗi, không mất lượt).
  - Nếu trúng ô tàu: tăng `ship.hits`; nếu `ship.hits === ship.length` → `ship.isSunk = true`, phát event `SHIP_SUNK`.
  - Nếu tất cả tàu của đối thủ đều `isSunk === true` → chuyển `phase = 'GAME_OVER'`, gán `winnerId`, `winReason = 'ALL_SHIPS_SUNK'`.
  - Nếu chưa kết thúc: giữ nguyên `activePlayerIndex` nếu `(outcome === 'hit' || outcome === 'sunk') && settings.bonusTurnOnHit`, ngược lại đổi lượt `1 - activePlayerIndex`.

### 4.6. Bảo mật thông tin ẩn (`projectStateForPlayer`)
Server **luôn** gọi `projectStateForPlayer(state, viewerId)` trước khi phát `game:init` hoặc `game:update`:
- Với **lưới của chính `viewerId`**: giữ nguyên `ships` và `incomingShots`.
- Với **lưới của đối thủ**:
  - Khi `phase !== 'GAME_OVER'`:
    - `ships` chỉ giữ lại các tàu có `isSunk === true` (để client vẽ tàu đã chìm). Các tàu chưa chìm bị loại bỏ hoàn toàn khỏi payload.
    - Trả thêm `enemyFleetSummary: Array<{ id: ShipId; length: number; isSunk: boolean }>` (không chứa tọa độ) để UI hiển thị thanh trạng thái tàu còn sống/đã chìm.
    - `incomingShots` giữ nguyên (chỉ gồm các ô đã bắn và kết quả `miss`/`hit`/`sunk`).
  - Khi `phase === 'GAME_OVER'`: trả toàn bộ `ships` của đối thủ để cả 2 bên xem lại bản đồ đầy đủ.

---

## 5. Thiết kế Server (`packages/server/src/battleship/`)

### 5.1. Namespace & Tích hợp
- `setupSocketServer` trong `packages/server/src/socketServer.ts` vốn đã trả về `{ io, roomManager }`.
- Trong [server.ts](file:///Users/thien.buix/Documents/Games/Monopoly/packages/server/src/server.ts), sau dòng `const { io } = setupSocketServer(app.server);` chỉ cần gọi thêm `registerBattleshipSocket(io);`.
- Toàn bộ Battleship chạy trên `io.of('/battleship')` — hoàn toàn tách biệt khỏi Monopoly.

### 5.2. Giao thức Socket.IO (`/battleship`)

**Client → Server** (dùng ack callback `{ success, error?, ... }` giống Monopoly):
- `room:create`: `{ playerName, settings? }` → `{ roomId, playerId, sessionToken, room }`
- `room:join`: `{ roomId, playerName, sessionToken? }` → hỗ trợ vào phòng mới hoặc reconnect bằng `sessionToken`
- `room:leave`: `{ roomId }`
- `room:update_settings`: `{ roomId, settings }` (chỉ Host, trước khi bắt đầu)
- `room:add_bot`: `{ roomId, difficulty: 'cadet' | 'captain' }` (chỉ Host, khi phòng chỉ có 1 người)
- `room:remove_bot`: `{ roomId }` (chỉ Host)
- `room:start`: `{ roomId }` (chỉ Host, khi đủ 2 slot)
- `game:place_fleet`: `{ roomId, ships }` (xếp & xác nhận sẵn sàng)
- `game:fire`: `{ roomId, row, col }`
- `game:surrender`: `{ roomId }`
- `game:rematch`: `{ roomId }` — đồng ý tái đấu sau khi `GAME_OVER`:
  - **Đấu Bot**: Tái đấu ngay lập tức (Bot tự đồng ý), quay về `PLACEMENT`.
  - **PvP** *(đề xuất mặc định)*: Cần cả 2 người chơi cùng bấm **Tái đấu** (mutual consent, lưu `rematchVotes: string[]` trong `room:state`) để người còn lại kịp xem vị trí tàu đối thủ vừa mở khóa trước khi vào ván mới.
- `game:reaction`: `{ roomId, emoji }` (còi tàu, vỗ tay, nổ...)

**Server → Client**:
- `room:state`: Trạng thái phòng (danh sách người chơi, host, settings, online status, `isGameStarted`, `rematchVotes`)
- `game:init`: `{ state: ProjectedBattleshipState }` (riêng từng `socketId`)
- `game:update`: `{ state: ProjectedBattleshipState, events: BattleshipEvent[] }` (riêng từng `socketId`)
- `game:timer`: `{ phase: 'PLACEMENT' | 'BATTLE', remainingSeconds: number, playerId?: string }`
- `game:reaction`: `{ playerId, emoji }`
- `error:message`: `{ message }`

### 5.3. Timer, Reconnect & Cleanup
- **Placement Timeout**: Nếu bật `placementTimeSeconds > 0` và hết giờ mà có người chưa `CONFIRM_PLACEMENT`, server tự sinh đội hình bằng `generateRandomFleet` cho người đó và bắt đầu `BATTLE`.
- **Turn Timeout**: Nếu bật `turnTimeSeconds > 0` và hết giờ lượt bắn, server tự bắn 1 ô hợp lệ ngẫu nhiên cho người đang tới lượt.
- **Reconnect**: Lưu `one_battleship_session` (`{ roomId, sessionToken, playerName }`) ở `localStorage` phía client. Khi rớt mạng và nối lại, gửi `room:join` kèm `sessionToken` để nhận lại `room:state` + `game:init` (đã qua `projectStateForPlayer`).
- **Thoát giữa trận (`room:leave`) vs Mất kết nối** *(đề xuất mặc định)*:
  - **Chủ động bấm "← Thoát" (`room:leave`) khi đang `PLACEMENT` / `BATTLE`**: Xóa `one_battleship_session` phía client và kích hoạt ngay `SURRENDER` trên server để đối thủ thắng ngay, không bị treo trận.
  - **Rớt mạng ngoài ý muốn (`disconnect`)**: Giữ nguyên slot để reconnect và hiển thị trạng thái "Đối thủ mất kết nối". Nếu `turnTimeSeconds > 0`, đồng hồ lượt vẫn chạy bình thường (hết giờ tự bắn). Nếu `turnTimeSeconds === 0` (không giới hạn lượt), chờ tối đa **60 giây** để reconnect; quá 60 giây tự xử thua (`SURRENDER`) cho người mất kết nối.
- **Room Cleanup**: Tự xóa phòng nếu toàn bộ người chơi thật đã thoát/offline quá 5 phút.

### 5.4. Bot AI (`packages/server/src/battleship/bot.ts`)
- **Xếp tàu**: Ngay khi vào `PLACEMENT`, Bot tự gọi `generateRandomFleet` và xác nhận sau độ trễ nhỏ (~500ms).
- **Lượt bắn** (delay tự nhiên 600–900ms để người chơi kịp nhìn hiệu ứng):
  - **Cadet (Dễ–Trung bình)**:
    - Nếu có ô `hit` thuộc tàu chưa chìm → chọn ngẫu nhiên 1 trong 4 ô kề (trên/dưới/trái/phải) chưa bắn.
    - Ngược lại → bắn ngẫu nhiên ô chưa bắn.
  - **Captain (Thông minh)**:
    - **Chế độ Target**: Khi có ô `hit` chưa chìm:
      - Nếu có ≥ 2 ô `hit` cùng hàng hoặc cùng cột → khóa trục (ngang/dọc), ưu tiên bắn 2 đầu mút của chuỗi đó.
      - Nếu chỉ có 1 ô `hit` → bắn 4 hướng kề có khả năng chứa tàu còn sống lớn nhất.
    - **Chế độ Hunt**: Tính **bản đồ mật độ xác suất (Probability Heatmap)** bằng cách đếm số cách đặt hợp lệ của tất cả tàu còn sống của đối thủ đi qua từng ô chưa bắn (tự động bao hàm ưu thế checkerboard/parity theo tàu nhỏ nhất còn sống), rồi chọn ô có điểm cao nhất (có tie-break ngẫu nhiên để Bot không bắn lặp khuôn).

---

## 6. Thiết kế Client MVP 2D (`packages/client/src/games/battleship/`)

### 6.1. Tách lớp Renderer (Sẵn sàng cho 3D sau này)
Mọi tương tác bàn cờ đi qua một interface chuẩn `BattleshipBoardProps`:
```ts
export interface BattleshipBoardProps {
  gridSize: number;
  mode: 'placement' | 'own' | 'enemy';
  ships: PlacedShip[];              // Với 'enemy', chỉ chứa tàu đã chìm (hoặc toàn bộ khi GAME_OVER)
  shots: ShotRecord[];              // Các phát bắn trên lưới này
  interactive: boolean;
  previewCells?: Array<Coord & { valid: boolean }>; // Bóng mờ khi xếp tàu
  lastShot?: Coord | null;
  onCellClick?: (coord: Coord) => void;
  onCellHover?: (coord: Coord | null) => void;
}
```
- **MVP**: Implement `BattleshipBoard2D.tsx` (CSS Grid 10×10 với tọa độ `A–J` / `1–10`, nền hải đồ xanh dương nhạt / đường kinh vĩ tuyến, silhouette SVG 5 loại tàu ONE với điểm nhấn Magenta `#E1007A`, hiệu ứng sóng nước khi trượt, đốm lửa/chấn động khi trúng, viền đỏ + biểu tượng chìm khi `sunk`).
- **Giai đoạn 3D sau này**: Chỉ cần tạo `BattleshipBoard3D.tsx` dùng chung `BattleshipBoardProps` và thêm nút toggle 2D/3D trên thanh HUD, không phải sửa `BattleshipApp`, `useBattleshipSocket` hay engine.

### 6.2. Luồng màn hình & Wireframe

#### 1) Lobby Battleship (`/battleship`)
- Chia 2 cột gọn gàng:
  - **Tạo phòng / Đấu nhanh với Bot**: Nhập tên thuyền trưởng → nút **Tạo phòng PvP** hoặc **Đấu ngay với Bot** (chọn `Cadet` / `Captain`).
  - **Vào phòng bằng mã**: Nhập mã phòng 6 ký tự (hoặc tự điền từ `?room=...`).
- Khi đã vào phòng chờ: Hiện mã phòng + nút Copy link + QR LAN (lấy từ `/api/network-info` có sẵn), 2 slot người chơi, công tắc cài đặt (`Bắn trúng được bắn tiếp`, `Thời gian mỗi lượt`), nút `Thêm Bot` (nếu Host muốn đấu Bot), và nút **Bắt đầu xếp tàu**.

#### 2) Giai đoạn Xếp tàu (`PLACEMENT`)
```text
+-------------------------------------------------------------------+
|  ⚓ ONE Battleship | Xếp đội tàu (00:48)    [← Thoát] [EN|VI|...] |
+-------------------------------------------------------------------+
|      A B C D E F G H I J            |  ĐỘI TÀU CỦA BẠN            |
|   1 [ . . . . . . . . . . ]         |  [x] ONE Innovation (5)     |
|   2 [ . [===5===] . . . . ]         |  [ ] ONE Apus (4)  <-- chọn |
|   3 [ . . . . . . . . . . ]         |  [ ] Feeder Vessel (3)      |
|  .. [ . . . . . . . . . . ]         |  [ ] Bunker Barge (3)       |
|  10 [ . . . . . . . . . . ]         |  [ ] Pilot Boat (2)         |
|                                     |                             |
|                                     |  [Xoay (R)] [Ngẫu nhiên]    |
|                                     |  [Xóa hết]                  |
|                                     |  [ ✓ SẴN SÀNG CHIẾN ĐẤU ]   |
+-------------------------------------------------------------------+
```
- Hỗ trợ click chọn tàu → hover xem bóng mờ (xanh = hợp lệ, đỏ = đụng/tràn) → click để đặt; click vào tàu đã đặt trên lưới để nhấc ra đặt lại; phím `R` để xoay ngang/dọc.

#### 3) Giai đoạn Giao chiến (`BATTLE`)
- **Desktop**: Hai bàn cờ song song — bên trái là **Hạm đội của bạn** (nhỏ hơn một chút, thấy rõ tàu mình và vết đạn đối thủ), bên phải là **Hải đồ đối thủ** (ưu tiên kích thước lớn, có crosshair khi hover ô chưa bắn). Phía trên là thanh lượt đi + đồng hồ đếm ngược; phía dưới mỗi lưới là danh sách 5 tàu (xám/gạch ngang khi đã chìm).
- **Mobile**: Thanh tab chuyển nhanh `[Hải đồ địch] / [Hạm đội của bạn]`. Tự động chuyển sang **Hải đồ địch** khi tới lượt mình bắn, và tự chuyển (sau 0.8s) sang **Hạm đội của bạn** khi đối thủ bắn để thấy đạn rơi.

#### 4) Màn hình Kết thúc (`GAME_OVER`)
- Modal tổng kết: Người chiến thắng, lý do thắng (Đánh chìm toàn bộ / Đối thủ đầu hàng), thống kê 2 bên (Số phát bắn, Số phát trúng, Độ chính xác %), nền phía sau mở khóa hiển thị toàn bộ tàu còn lại của đối thủ.
- Nút **Tái đấu (Rematch)** (cả 2 giữ phòng và vào lại `PLACEMENT` ngay) và **Về trang chọn game**.

### 6.3. Đa ngôn ngữ (i18n) & Âm thanh
- **i18n**: Tái sử dụng `useI18n()` để lấy ngôn ngữ hiện tại (`en | vi | ko | zh`) và component `LanguageToggle`, nhưng từ điển chuỗi của Battleship đặt riêng trong `src/games/battleship/i18n/` để không làm phình bộ dịch Monopoly.
- **Âm thanh**: Dùng Web Audio API nhẹ (có nút tắt/bật tiếng trên header): tiếng đặt tàu, tiếng bắn trượt (*splash*), tiếng nổ trúng (*hit*), tiếng còi tàu chìm (*sunk*), và nhạc hiệu thắng/thua.

---

## 7. Chiến lược Kiểm thử (Testing & Verification)

1. **Unit tests (`packages/battleship-shared/tests/`)**:
   - `validateFleetPlacement`: đủ tàu, thiếu tàu, tràn biên, chồng đè, đặt sát cạnh hợp lệ.
   - `generateRandomFleet`: sinh 100 bàn ngẫu nhiên đều hợp lệ.
   - `dispatch`: bắn trượt đổi lượt, bắn trúng giữ/đổi lượt theo `bonusTurnOnHit`, bắn trùng ô bị từ chối, đánh chìm từng tàu, thắng khi tàu cuối chìm, đầu hàng.
   - **Security test**: kiểm tra `projectStateForPlayer` ở cả `PLACEMENT` và `BATTLE` tuyệt đối không chứa tọa độ bất kỳ tàu chưa chìm nào của đối thủ; ở `GAME_OVER` thì mở đầy đủ.
2. **Server integration tests (`packages/server/tests/`)**:
   - Test namespace `/battleship` end-to-end với `socket.io-client`: tạo phòng, join, reconnect bằng `sessionToken`, timeout tự xếp tàu / tự bắn, Bot Captain & Cadet chơi trọn ván tới `GAME_OVER`, Rematch.
   - Chạy lại toàn bộ test suite hiện tại của Monopoly (`packages/shared`, `packages/server`, `packages/client`) để xác nhận **0 regression**.
3. **Build & Manual Smoke Test**:
   - Chạy `npm run build` toàn workspace (shared + battleship-shared + server + client).
   - Kiểm tra cả 2 luồng trên trình duyệt: Game Hub `/` → `/monopoly` (kể cả `/?watch=...`) và `/` → `/battleship` (PvP 2 tab + Solo vs Bot trên desktop & mobile viewport).

---

## 8. Phần để lại cho Builder (Implementation Details)

Các chi tiết sau được để mở cho quá trình lập kế hoạch và triển khai mà không làm thay đổi thiết kế tổng thể:
- Thiết kế SVG chi tiết của 5 mẫu tàu ONE và micro-animation (sóng nước, nổ, rung nhẹ khi trúng đạn).
- Cách chia component con bên trong `src/games/battleship/components/` và cấu trúc file CSS.
- Thời gian delay cụ thể giữa hiệu ứng bắn và tự chuyển tab trên mobile (gợi ý ~700–900ms).
- Chi tiết thuật toán sinh mã phòng 6 ký tự và danh sách emoji reaction của Battleship.
