# 🚢 ONE Monopoly — Maritime Empire & Global Logistics

<p>
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square" alt="TypeScript 5.7" height="20" />
  <img src="https://img.shields.io/badge/React-18.3-087EA4?style=flat-square" alt="React 18.3" height="20" />
  <img src="https://img.shields.io/badge/Fastify-5.2-222222?style=flat-square" alt="Fastify 5.2" height="20" />
  <img src="https://img.shields.io/badge/Socket.IO-4.8-111111?style=flat-square" alt="Socket.IO 4.8" height="20" />
  <img src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square" alt="Vite 6.0" height="20" />
  <img src="https://img.shields.io/badge/License-MIT-E1007A?style=flat-square" alt="MIT License" height="20" />
</p>

> A real-time multiplayer **Maritime Monopoly & Global Container Logistics** web game inspired by **ONE (Ocean Network Express)** — featuring 2–4 player rooms & AI bots, switchable **3D Isometric / 2D Nautical Chart** board views, 3D vessels & stacked containers, auto-tracking camera, and customizable lobby rules.

![ONE Monopoly — 3D Isometric Board & Interactive Dice](docs/screenshots/board-3d-gameplay.png)

---

## 📑 Table of Contents

- [ONE Cargo Balance](#one-cargo-balance)
- [ONE Fleet Merge](#one-fleet-merge)
- [ONE Harbor Race](#one-harbor-race)
- [📸 Screenshots](#-screenshots)
- [✨ Key Features](#-key-features)
- [🎮 Game Modes](#-game-modes)
- [⚙️ Custom Game Rules](#️-custom-game-rules)
- [⌨️ Keyboard Shortcuts & Camera Controls](#️-keyboard-shortcuts--camera-controls)
- [🏗️ Monorepo Architecture](#️-monorepo-architecture)
- [🛠️ Tech Stack](#️-tech-stack)
- [🚀 Getting Started](#-getting-started)
- [🧪 Running Tests](#-running-tests)
- [☁️ Production Deployment](#️-production-deployment)
- [👥 Authors](#-authors)
- [📄 License](#-license)

---

## ONE Cargo Balance

Open `/cargo-balance` to load a floating container ship with a quayside crane. Click the deck or nudge the trolley with WASD or the arrow keys. Press **R** to turn the spreader and **Space** to release the load. Watch the clinometer as the cargo settles.

Solo Voyage rewards balanced loads as the swell builds. In a local duel, pass the controls to another captain or play against the AI. Both captains draw from the same manifest. The last captain to drop a container loses if the ship capsizes or cargo goes overboard. The rigid-body simulation runs entirely in the browser.

## ONE Fleet Merge

Open **ONE Fleet Merge** in the hub or visit `/fleet-merge`. Swipe, use the arrow keys or WASD to slide all cargo across a 4×4 basin. Equal vessels combine into the next class. Commission the **2048 ONE Apus** to unlock endless play. The salvage crane can rewind three moves per voyage.

**Harbor Surge** doubles points for a merge in the marked berth on every tenth move. Every 25th move spawns a buoy that can pair with a vessel worth up to 128. Use the compass to orbit, scroll to zoom, or switch to the 2D chart during a voyage. Board state, crane charges, records and the fleet logbook are saved on this browser.

## ONE Harbor Race

Open **Harbor Race** in the Games Hub, or visit `/harbor-race` on the running server. Race two or four ships per captain to the lighthouse. Solo races run in the browser and resume on the same device. Online rooms support two to four captains and bots. The host can share the invite link from the lobby.

Choose one or two dice and exact or bounce-back docking before the race. The in-game **Rules** guide explains the buoys, blockades, and the two-dice docking exception. Drag the 3D table to orbit, scroll to zoom, and press **F** to switch fast movement on or off.

The shared rules and AI live in `packages/harbor-race-shared`. Run `npm run test:harbor-race-shared` for the rules suite. The root build includes the game, and the existing Fastify server serves both its route and its Socket.IO namespace.

## 📸 Screenshots

| Lobby & Custom Game Rules | Center-Arc Board Reactions |
| :---: | :---: |
| ![Lobby & Custom Game Rules](docs/screenshots/custom-rules-lobby.png) | ![Center Arc Reaction Effect](docs/screenshots/board-reaction-effect.png) |
| **Auto-Track Camera Following Active Ship (3D)** | **2D Pacific Nautical Chart View** |
| ![Camera Auto-Track](docs/screenshots/camera-auto-track.png) | ![2D Pacific Chart View](docs/screenshots/board-2d-zoom.png) |

---

## ✨ Key Features

- **🌐 Real-Time Multiplayer & AI Rivals:** Create private rooms (`ONE-XXXX`) for 2–4 players over Socket.IO with automatic session-token reconnection, or jump straight into matches against AI bots with distinct playstyles (`AI First Mate`, `Empty Repositioner`, `Coastal Liner`).
- **🗺️ 3D Isometric & 2D Pacific Chart Views:**
  - Seamlessly switch between **3D Isometric** (day/night sky lighting, maritime storms, 3D mountain terrain, `.glb` ship models via `@google/model-viewer`) and a crisp **2D Nautical Chart**.
  - **6-Face 3D Stacked Container Towers (`ContainerStack3D`):** Upgraded ports visually stack ONE Magenta containers by level alongside Green Fleet badges.
- **🎥 Board Zoom, Pan & Player Auto-Track Camera:**
  - Smooth zoom (`75% – 220%`) using `Ctrl + Scroll` (or `Cmd + Scroll` / trackpad pinch) and drag-to-pan when zoomed in.
  - **Auto-Track Camera (`Track` button or `T` key):** Automatically zooms and follows the active player's vessel tile-by-tile, glides to the next captain on turn changes, and yields cleanly whenever you manually pan or reset.
- **🎲 Clickable On-Board Dice:** When it is your turn to roll, the 3D/2D dice in the center of the board highlight with a **`🎲 Click to roll`** prompt so you can roll directly by clicking the dice or pressing `Space`.
- **🔥 Center-Arc Board Reactions with Anti-Spam:** 6 maritime reactions (`🚢 📦 💸 👏 🔥 🛟`) arc from the reaction bar into the center of the board with squash-and-stretch landing, expanding ripples, and vessel-colored sparks — protected by a **1.5s client + server cooldown**.
- **🔊 Zero-Dependency Web Audio SFX (`soundEngine`):** Synthesized dice rattles, movement cues, rent/card chimes, reaction pops, and victory fanfare with instant mute toggle (`M`).
- **🌏 Bilingual UI (English / Vietnamese):** Full EN/VI support across the lobby, board HUD, cards, notifications, and in-game Mode Guide modal.

---

## 🎮 Game Modes

### 1. Classic Monopoly (Maritime Empire)
- A **32-tile** global shipping board featuring major container hubs (`SGSIN`, `VNSGN`, `VNCMP`, `HKHKG`, `JPTYO`, `KRPUS`, `NLRTM`, `DEHAM`, `USLAX`, `USSAV`, `ITGOA`, `ESVLC`, etc.).
- Acquire ports, complete Service Loop color sets, build Level 1–4 container stacks, and upgrade to **Green Fleet**.
- **Skip Buy:** Leaves ports unowned by default (or triggers public auctions when enabled in Custom Game Rules).
- Includes **1.3× Hostile Takeovers**, **Canal Transit (`$50M`)**, **Player-to-Player Trade Desk**, **Secret Missions**, and **Customs Hold / Storm** events.

### 2. Global Logistics (Container Freight Simulation)
- Manage **Laden Export**, **Cold-Chain Reefer**, and **Empty Container** bookings across ports based on live yard supply, empty targets, and import truck queues.
- **Feeder Routes:** Dispatch short-sea feeder legs for strategic cargo repositioning and bonus payouts.
- **Sealed Tenders:** Submit hidden freight bids to win exclusive port terminal contracts.
- **World Port Atlas:** Inspect miniature port quays, cargo manifests, and discharge receipts right on the board.

---

## ⚙️ Custom Game Rules

Before starting a match, the room host can open **`⚙️ Custom Game Rules`** in the lobby, pick from **3 one-click presets** (`Fast` / `Standard` / `Tycoon` or `Long Haul`), or customize individual rules:

| Scope | Setting | Options | Default |
| :--- | :--- | :--- | :--- |
| **Common** | Turn Timer (`turnTimeSeconds`) | `30s` / `45s` / `60s` / `∞` (Unlimited) | `45s` |
| **Classic** | On Skip Unowned Port (`auctionOnSkip`) | Leave Empty (`false`) / Open Auction (`true`) | Leave Empty |
| **Classic** | Starting Cash (`startingBalance`) | `$1,000M` / `$1,500M` / `$2,500M` | `$1,500M` |
| **Classic** | Pass GO Bonus (`goReward`) | `+$150M` / `+$200M` / `+$300M` | `+$200M` |
| **Classic** | 1.3× Port Takeover (`enableTakeover`) | On / Off | On |
| **Classic** | Canal Transit (`enableCanalTransit`) | On / Off | On |
| **Classic** | Secret Missions (`enableSecretMissions`) | On / Off | On |
| **Logistics** | Delivery Target (`deliveryTarget`) | `2` / `3` / `5` deliveries | `3` deliveries |
| **Logistics** | Round Limit (`roundLimit`) | `6` / `8` / `12` rounds | `8` rounds |
| **Logistics** | Sealed Tenders (`enableTenders`) | On / Off | On |
| **Logistics** | Feeder Routes (`enableFeeder`) | On / Off | On |

---

## ⌨️ Keyboard Shortcuts & Camera Controls

| Key / Gesture | Action |
| :--- | :--- |
| `Space` or **Click Dice** | Roll dice (on your turn) / End turn / Fast-forward ship movement |
| `F` | Fast-forward ship to destination |
| `T` | Toggle **Auto-Track Camera** on active player |
| `Ctrl + Scroll` (`Cmd + Scroll` / Pinch) | Zoom board in / out (`75% – 220%`) |
| `+` / `-` / `0` | Zoom in / Zoom out / Reset zoom to `100%` |
| Drag on board | Pan camera when zoomed `> 100%` |
| `2` / `3` | Switch between **2D Chart** and **3D Isometric** views |
| `M` | Mute / Unmute sound effects (SFX) |
| `Esc` | Close active dialog / modal |

---

## 🏗️ Monorepo Architecture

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
│   ├── shared/          # Pure TypeScript game engine, Classic & Logistics rules, AI bots (146 tests)
│   ├── server/          # Fastify + Socket.IO server, RoomManager, turn timers, reaction rate-limiting
│   └── client/          # React 18 SPA, 3D/2D Board, Zoom/Auto-Track camera, Web Audio SFX (88 tests)
├── docs/
│   └── screenshots/     # Gameplay screenshots used in README
├── Dockerfile           # Multi-stage production Docker build (serves both API & Client)
├── vercel.json          # SPA rewrite & static asset cache configuration for Vercel frontend deploys
└── package.json         # npm workspaces root scripts
```

---

## 🛠️ Tech Stack

- **Frontend:** React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3, Framer Motion, Lucide Icons, `@google/model-viewer`, Web Audio API, `socket.io-client`.
- **Backend:** Node.js 20+, Fastify 5, `@fastify/cors`, `@fastify/static`, Socket.IO 4.
- **Testing:** Node.js native test runner (`node --test`) + `tsx`.

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/bxthien/one-monopoly-game.git
cd one-monopoly-game
npm install
```

### 2. Build All Workspaces
```bash
npm run build
```

### 3. Run in Production Mode (Single Server)
```bash
npm start
```
Open **http://localhost:3000** in your browser.

### 4. Run in Development Mode (Hot Reload)
Run two terminals side-by-side:
```bash
# Terminal 1 — Backend Socket.IO server (port 3000)
npm run dev:server

# Terminal 2 — Frontend Vite dev server (port 5173)
npm run dev:client
```

---

## 🧪 Running Tests

```bash
# Shared game engine & logistics core tests (146 tests)
npm run test:shared

# Client board, travel playback, terrain, port atlas & draft tests (88 tests)
npm test --workspace=@one-monopoly/client
```

---

## ☁️ Production Deployment

### Option 1: All-in-One Docker Container (Render, Railway, Fly.io, VPS)
The included multi-stage `Dockerfile` builds `shared`, `server`, and `client` and serves both the SPA and Socket.IO backend on a single `PORT` (default `3000`):

```bash
docker build -t one-monopoly .
docker run -p 3000:3000 -e PORT=3000 one-monopoly
```

### Option 2: Split Frontend (Vercel) + Backend (Render / Railway / Fly.io)
> **Note:** Vercel is serverless and does not support long-lived Socket.IO WebSocket connections for `packages/server`. Host the backend on a persistent Node.js / Docker platform and point the Vercel frontend to it.

1. **Deploy Backend:** Deploy this repo using `Dockerfile` (or build with `npm run build` and start with `npm start`).
2. **Deploy Frontend on Vercel:**
   - `vercel.json` is pre-configured with safe SPA rewrites and static asset cache headers.
   - Set the environment variable in Vercel:
     ```env
     VITE_SERVER_URL=https://<your-backend-domain>
     ```

---

## 👥 Authors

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
