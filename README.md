# stx-room-api (Hub_v1)

Last updated: 2026-03-12 17:00 IST

Backend and frontend for live voice rooms with lobby flow and Stacks-ready object linking.

## What It Does

- Creates and manages rooms/lobbies
- Issues LiveKit access tokens per room
- Supports multi-user voice room join flow
- Tracks lobby flow state (`lobby -> room -> module -> action -> closed`)
- Stores wallet-link records (off-chain)
- Stores object binding records and ownership checks (off-chain)

## What It Does Not Do Yet

- No on-chain contract execution from backend
- No x402 payment settlement flow yet
- No SIP-009/SFT mint/burn flows wired yet

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node + Express + TypeScript
- Voice transport: LiveKit

## Architecture (Separation of Concerns)

1. Frontend adapters (`2D`, `3D`)
- Rendering and UI only
- Can be swapped without changing backend contracts

2. Social backend core
- Room/lobby APIs
- Voice token issuance
- Flow state transitions

3. Stacks integration boundary
- Wallet link and object binding endpoints now
- On-chain settlement/contracts as next phase

## Clarity Contract Examples (Added)

- `clarity/contracts/btchub-lobby.clar`
  - on-chain lobby lifecycle + flow-state anchoring
- `clarity/contracts/btchub-objects.clar`
  - on-chain object binding and owner-gated updates

These examples are included to prove contract architecture direction and ecosystem alignment.

## Contract Diagram

```mermaid
flowchart LR
    A[Room API Off-chain] --> B[btchub-lobby.clar]
    A --> C[btchub-objects.clar]
    B --> D[Flow states<br/>lobby room module action closed]
    C --> E[Object binding<br/>object-id contract-id token-id]
    D --> F[Future rewards settlement]
    E --> F
```

## System Diagram

```mermaid
flowchart LR
    A[Frontend Adapters<br/>2D 3D iframe future] --> B[Room API<br/>Express]
    B --> C[LiveKit Token Issuer]
    B --> D[Lobby Flow Engine]
    B --> E[Stacks Integration Boundary<br/>wallet links object bindings]
    E --> F[Future Contracts<br/>lobby objects rewards]
```

## API Surface (Current)

Health:
- `GET /health`

Rooms/lobby:
- `POST /rooms`
- `GET /rooms`
- `POST /rooms/:roomId/join`
- `POST /rooms/:roomId/leave`
- `POST /rooms/:roomId/flow`
- `GET /rooms/:roomId/events`

Voice token:
- `POST /token` (room-aware LiveKit token)

Stacks-ready endpoints (off-chain now):
- `POST /wallet/link`
- `POST /objects/bind`
- `GET /objects/:objectId/ownership`

## Project Structure

```text
Hub_v1/
  backend/
    src/server.ts
  clarity/
    contracts/
      btchub-lobby.clar
      btchub-objects.clar
  frontend/
    src/components/
      VoiceRoom.tsx
      WorldContainer.tsx
      TableView.tsx
      ThreeWorldView.tsx
      ParticipantList.tsx
```

## Local Setup

Prerequisites:
- Node.js 18+
- LiveKit server (cloud or self-hosted)

Backend env (`backend/.env`):

```env
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_URL=wss://your-livekit-host
PORT=4000
CORS_ORIGIN=http://127.0.0.1:5173
```

Frontend env (`frontend/.env`):

```env
VITE_API_BASE_URL=http://127.0.0.1:4000
```

Run:

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open: `http://127.0.0.1:5173`

## Grant Alignment Plan

Phase 1 (current):
- stable room/lobby + voice token infrastructure
- frontend/backend modular separation

Phase 2:
- new BTCHub contracts (`btchub-lobby`, `btchub-objects`)
- ownership verification tied to contract state

Phase 3:
- rewards/settlement contract path
- x402 paid endpoint integration

## Ecosystem References

- Trustless Rewards Smart Contract: `https://gamefi-stacks.gitbook.io/stacks-degens-gaming-universe/trustless-rewards/smart-contract`
- Flow Lobbies: `https://gamefi-stacks.gitbook.io/stacks-degens-gaming-universe/trustless-rewards/flow-lobbies`

## Progress Log

- 2026-03-12 09:44 IST: initial scaffold
- 2026-03-12 10:57 IST: LiveKit token flow verified
- 2026-03-12 12:10 IST: audio capture defaults + mic warmup + connection states
- 2026-03-12 12:26 IST: grant architecture plan added (`Ecosystem/stacks/BTCHUB_GRANT_ARCHITECTURE_PLAN.md`)
- 2026-03-12 12:31 IST: architecture/flow/roadmap diagrams added in grant plan
- 2026-03-12 12:38 IST: README tightened for grant reviewers and repo publication
- 2026-03-12 16:58 IST: added Clarity contract examples (`btchub-lobby`, `btchub-objects`)
- 2026-03-12 17:00 IST: added contract architecture diagram + ecosystem references in README
