# 🚢 ONE Monopoly — Maritime Empire & Global Logistics

<p>
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square" alt="TypeScript 5.7" height="20" />
  <img src="https://img.shields.io/badge/React-18.3-087EA4?style=flat-square" alt="React 18.3" height="20" />
  <img src="https://img.shields.io/badge/Fastify-5.2-222222?style=flat-square" alt="Fastify 5.2" height="20" />
  <img src="https://img.shields.io/badge/Socket.IO-4.8-111111?style=flat-square" alt="Socket.IO 4.8" height="20" />
  <img src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square" alt="Vite 6.0" height="20" />
  <img src="https://img.shields.io/badge/License-MIT-E1007A?style=flat-square" alt="MIT License" height="20" />
</p>

> **Cờ Tỷ Phú Hàng Hải & Vận Tải Container Toàn Cầu** lấy cảm hứng từ hãng tàu **ONE (Ocean Network Express)** — hỗ trợ chơi trực tuyến nhiều người (Realtime Multiplayer 2–4 người hoặc đấu Bot AI), bàn cờ **3D Isometric / 2D Hải đồ**, hiệu ứng tàu/container 3D và tùy chỉnh luật chơi linh hoạt ngay trong phòng chờ.

![ONE Monopoly — Bàn cờ 3D Isometric & Xúc xắc tương tác](docs/screenshots/board-3d-gameplay.png)

---

## 📑 Mục lục

- [📸 Hình ảnh trong game](#-hình-ảnh-trong-game)
- [✨ Tính năng nổi bật](#-tính-năng-nổi-bật)
- [🎮 2 Chế độ chơi](#-2-chế-độ-chơi)
- [⚙️ Tùy chỉnh luật chơi (Custom Game Rules)](#️-tùy-chỉnh-luật-chơi-custom-game-rules)
- [⌨️ Phím tắt & Điều khiển Camera](#️-phím-tắt--điều-khiển-camera)
- [🏗️ Kiến trúc Monorepo](#️-kiến-trúc-monorepo)
- [🛠️ Công nghệ sử dụng](#️-công-nghệ-sử-dụng)
- [🚀 Cài đặt & Chạy Local](#-cài-đặt--chạy-local)
- [🧪 Chạy Unit Tests](#-chạy-unit-tests)
- [☁️ Triển khai Production (Deploy)](#️-triển-khai-production-deploy)
- [👥 Tác giả](#-tác-giả)

---

## 📸 Hình ảnh trong game

| Phòng chờ & Tùy chỉnh luật chơi | Biểu cảm phóng vào giữa bàn cờ |
| :---: | :---: |
| ![Lobby & Custom Game Rules](docs/screenshots/custom-rules-lobby.png) | ![Center Arc Reaction Effect](docs/screenshots/board-reaction-effect.png) |
| **Camera Tracking tự động bám tàu (3D)** | **Góc nhìn 2D Hải đồ Thái Bình Dương** |
| ![Camera Auto-Track](docs/screenshots/camera-auto-track.png) | ![2D Pacific Chart View](docs/screenshots/board-2d-zoom.png) |

---

## ✨ Tính năng nổi bật

- **🌐 Realtime Multiplayer & Đấu Bot AI:** Tạo phòng (`ONE-XXXX`), chia sẻ mã phòng chơi 2–4 người qua WebSocket (Socket.IO), tự động reconnect bằng session token, hoặc chơi ngay với các đối thủ AI có phong cách riêng (`AI Thuyền Phó`, `Đội vỏ rỗng`, `Hãng tàu ven biển`).
- **🗺️ Bàn cờ 3D Isometric & 2D Hải đồ Thái Bình Dương:**
  - Chuyển đổi tức thì giữa góc nhìn **3D Isometric** (có chu kỳ ngày/đêm, hiệu ứng bão biển, dãy núi nổi 3D, mô hình tàu `.glb` qua `@google/model-viewer`) và **2D Hải đồ** sắc nét.
  - **Tháp Container 3D 6 mặt (`ContainerStack3D`):** Hiển thị container ONE Magenta xếp chồng trực quan theo cấp nâng cấp bến cảng và huy hiệu Tàu Xanh (`Green Fleet`).
- **🎥 Camera Zoom, Pan & Auto-Track Người Chơi:**
  - Phóng to/thu nhỏ (`75% – 220%`) bằng `Ctrl + Cuộn chuột` (hoặc `Cmd + Cuộn` / chụm 2 ngón trên trackpad), kéo chuột để pan khi đang zoom.
  - **Tracking tự động (`Theo dõi / Track` hoặc phím `T`):** Camera tự phóng và trượt mượt bám theo từng bước di chuyển của con tàu đang đến lượt, tự chuyển góc máy khi sang lượt người chơi kế tiếp, và tự nhả điều khiển khi bạn kéo tay.
- **🎲 Nhấn trực tiếp vào Xúc Xắc để tung:** Khi đến lượt, cặp xúc xắc 3D/2D giữa bàn cờ nổi bật với nút **`🎲 Nhấn để tung`**, cho phép bấm trực tiếp vào xúc xắc hoặc nhấn `Space`.
- **🔥 Biểu cảm phóng vào giữa bàn + Chống spam:** 6 biểu cảm hàng hải (`🚢 📦 💸 👏 🔥 🛟`) bay vòng cung đáp thẳng vào giữa bàn cờ với hiệu ứng nén-nảy (squash & stretch), vòng sóng lan tỏa và hạt sáng theo màu đội tàu — kèm cơ chế chống spam 2 lớp Client + Server (**1.5 giây / biểu cảm**).
- **🔊 Tổng hợp âm thanh Web Audio API (`soundEngine`):** Âm thanh xúc xắc, di chuyển, thu phí, rút thẻ, gửi biểu cảm và chiến thắng không cần file MP3 ngoài, có nút bật/tắt tiếng nhanh (`M`).
- **🌏 Song ngữ Tiếng Việt / Tiếng Anh (VI / EN):** Chuyển đổi ngôn ngữ toàn bộ giao diện, luật chơi, thẻ sự kiện và hướng dẫn (`ModeGuideModal`) ngay trong trận.

---

## 🎮 2 Chế độ chơi

### 1. Classic Monopoly (Cờ Tỷ Phú Hàng Hải)
- Bàn cờ **32 ô** xoay quanh các cảng container trọng điểm thế giới (`SGSIN`, `VNCMT`, `HKHKG`, `JPTYO`, `KRPUS`, `NLRTM`, `DEHAM`, `USLAX`, `USNYC`, `ITGOA`, `ESVLC`...).
- Mua bến cảng, gom đủ bộ tuyến (Service Loop), nâng cấp tháp container (Cấp 1–4) & gắn **Huy hiệu Tàu Xanh (Green Fleet)**.
- **Bỏ qua (Skip):** Mặc định để cảng trống (hoặc bật mở đấu giá công khai trong phần Tùy chỉnh luật chơi).
- Cơ chế đặc trưng: **Thâu tóm cảng thù địch (`1.3×`)**, **Kênh đào quá cảnh (`$50M`)**, **Đàm phán & Giao dịch tài sản (Trade Desk)**, **Nhiệm vụ bí mật (Secret Missions)** và **Hải quan giữ tàu / Cơn bão**.

### 2. Global Logistics (Vận Tải Container Toàn Cầu)
- Điều phối tàu nhận booking **Hàng xuất (Laden)**, **Hàng lạnh (Reefer)** và **Vỏ rỗng (Empty)** giữa các cảng dựa trên cung-cầu bãi container và lịch xe tải nhập khẩu thực tế.
- **Tuyến nhánh (Feeder Routes):** Điều tàu chạy nhánh ngắn gom/trả hàng chiến lược.
- **Đấu thầu kín (Sealed Tenders):** Bỏ giá thầu ẩn để giành hợp đồng bến cảng độc quyền.
- **Bản đồ cảng thế giới (`WorldPortAtlas`):** Xem mô hình cảng thu nhỏ và biên nhận xếp/dỡ hàng trực tiếp.

---

## ⚙️ Tùy chỉnh luật chơi (Custom Game Rules)

Chủ phòng có thể mở bảng **`⚙️ Tùy chỉnh luật chơi`** ngay tại Lobby trước khi bắt đầu, chọn nhanh **3 Preset** (`Nhanh` / `Tiêu chuẩn` / `Tỷ phú` hoặc `Đường dài`) hoặc tùy biến từng thông số:

| Nhóm | Thông số | Giá trị hỗ trợ | Mặc định |
| :--- | :--- | :--- | :--- |
| **Chung** | Thời gian mỗi lượt (`turnTimeSeconds`) | `30s` / `45s` / `60s` / `∞` (Không giới hạn) | `45s` |
| **Classic** | Hành động khi bấm **Bỏ qua** (`auctionOnSkip`) | Để cảng trống (`false`) / Mở đấu giá (`true`) | Để cảng trống |
| **Classic** | Vốn khởi đầu (`startingBalance`) | `$1,000M` / `$1,500M` / `$2,500M` | `$1,500M` |
| **Classic** | Thưởng qua ô GO (`goReward`) | `+$150M` / `+$200M` / `+$300M` | `+$200M` |
| **Classic** | Thâu tóm cảng `1.3×` (`enableTakeover`) | Bật / Tắt | Bật |
| **Classic** | Kênh đào quá cảnh (`enableCanalTransit`) | Bật / Tắt | Bật |
| **Classic** | Nhiệm vụ bí mật (`enableSecretMissions`) | Bật / Tắt | Bật |
| **Logistics** | Mục tiêu số chuyến (`deliveryTarget`) | `2` / `3` / `5` chuyến | `3` chuyến |
| **Logistics** | Giới hạn số vòng (`roundLimit`) | `6` / `8` / `12` vòng | `8` vòng |
| **Logistics** | Đấu thầu kín (`enableTenders`) | Bật / Tắt | Bật |
| **Logistics** | Tuyến nhánh Feeder (`enableFeeder`) | Bật / Tắt | Bật |

---

## ⌨️ Phím tắt & Điều khiển Camera

| Phím / Thao tác | Chức năng |
| :--- | :--- |
| `Space` hoặc **Click Xúc Xắc** | Tung xúc xắc (khi đến lượt) / Kết thúc lượt / Tua nhanh khi tàu đang chạy |
| `F` | Tua nhanh tàu đến đích (`Fast-forward`) |
| `T` | Bật / Tắt **Tracking tự động** theo tàu đang đến lượt |
| `Ctrl + Cuộn` (`Cmd + Cuộn` / Pinch) | Phóng to / Thu nhỏ bàn cờ (`75% – 220%`) |
| `+` / `-` / `0` | Phóng to / Thu nhỏ / Đặt lại về `100%` |
| Kéo chuột trên bàn cờ | Di chuyển góc nhìn (Pan) khi đang zoom `> 100%` |
| `2` / `3` | Chuyển nhanh góc nhìn **2D Hải đồ** / **3D Isometric** |
| `M` | Bật / Tắt hiệu ứng âm thanh (SFX) |
| `Esc` | Đóng hộp thoại / modal đang mở |

---

## 🏗️ Kiến trúc Monorepo

```mermaid
flowchart LR
  Client["@one-monopoly/client<br/>React 18 + Vite + Tailwind + Framer Motion"]
  Server["@one-monopoly/server<br/>Fastify 5 + Socket.IO 4"]
  Shared["@one-monopoly/shared<br/>Authoritative Game Engine & Types"]

  Client <-->|"WebSocket (Socket.IO)"| Server
  Client -.->|"Imports types, board data & selectors"| Shared
  Server -->|"Executes actions & validates rules"| Shared
```

```text
Monopoly/
├── packages/
│   ├── shared/          # Game engine thuần TypeScript, luật Classic & Logistics, AI Bots, 146 unit tests
│   ├── server/          # Fastify + Socket.IO server, RoomManager, turn timer, rate-limit chống spam
│   └── client/          # React 18 SPA, 3D/2D Board, Camera Zoom/Track, Web Audio SFX, 88 unit tests
├── docs/                # Tài liệu thiết kế & tham khảo
├── Dockerfile           # Multi-stage Docker build cho production (serve cả API + Client)
├── vercel.json          # Cấu hình SPA rewrite & cache headers khi deploy frontend trên Vercel
└── package.json         # npm workspaces root scripts
```

---

## 🛠️ Công nghệ sử dụng

- **Frontend:** React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3, Framer Motion, Lucide Icons, `@google/model-viewer`, Web Audio API, `socket.io-client`.
- **Backend:** Node.js 20+, Fastify 5, `@fastify/cors`, `@fastify/static`, Socket.IO 4.
- **Testing:** Node.js native test runner (`node --test`) + `tsx`.

---

## 🚀 Cài đặt & Chạy Local

### Yêu cầu môi trường
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`

### 1. Clone & Cài đặt dependencies
```bash
git clone https://github.com/bxthien/one-monopoly-game.git
cd one-monopoly-game
npm install
```

### 2. Build toàn bộ workspaces
```bash
npm run build
```

### 3. Chạy ở chế độ Production (1 server duy nhất)
```bash
npm start
```
Mở trình duyệt tại: **http://localhost:3000**

### 4. Chạy ở chế độ Development (Hot Reload)
Mở 2 terminal song song:
```bash
# Terminal 1 — Backend Socket.IO (port 3000)
npm run dev:server

# Terminal 2 — Frontend Vite Dev Server (port 5173)
npm run dev:client
```

---

## 🧪 Chạy Unit Tests

```bash
# Test Game Engine & Logistics Core (146 tests)
npm run test:shared

# Test Client Board, Travel Playback, Terrain, Port Atlas & Drafts (88 tests)
npm test --workspace=@one-monopoly/client
```

---

## ☁️ Triển khai Production (Deploy)

### Cách 1: All-in-one bằng Docker (Render, Railway, Fly.io, VPS)
Repo đã có sẵn `Dockerfile` multi-stage tự động build `shared`, `server`, `client` và phục vụ cả Frontend + Socket.IO Backend trên cùng 1 cổng (`PORT`, mặc định `3000`):

```bash
docker build -t one-monopoly .
docker run -p 3000:3000 -e PORT=3000 one-monopoly
```

### Cách 2: Tách Frontend (Vercel) + Backend (Render / Railway / Fly.io)
> **Lưu ý:** Vercel là nền tảng Serverless nên không duy trì được kết nối WebSocket (Socket.IO) lâu dài cho `packages/server`. Hãy deploy backend trên nền tảng hỗ trợ container/persistent Node.js (như Render, Railway, Fly.io) rồi trỏ frontend Vercel tới URL backend đó.

1. **Deploy Backend:** Deploy từ repo này bằng `Dockerfile` (hoặc build command `npm run build` và start command `npm start`).
2. **Deploy Frontend lên Vercel:**
   - File `vercel.json` đã cấu hình sẵn SPA fallback và cache headers an toàn cho assets.
   - Thiết lập biến môi trường trên Vercel:
     ```env
     VITE_SERVER_URL=https://<your-backend-domain>
     ```

---

## 👥 Tác giả

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/bxthien">
        <img src="https://github.com/bxthien.png?size=80" width="64" height="64" alt="bxthien" style="border-radius: 50%;" /><br />
        <sub><b>@bxthien</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/phanky1">
        <img src="https://github.com/phanky1.png?size=80" width="64" height="64" alt="phanky1" style="border-radius: 50%;" /><br />
        <sub><b>@phanky1</b></sub>
      </a>
    </td>
  </tr>
</table>

---

## 📄 License

Distributed under the **MIT License**.
