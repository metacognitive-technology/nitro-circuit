# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── 3d-game/            # 3D Racing Game (React + Three.js)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## Artifacts

### `artifacts/3d-game` (`@workspace/3d-game`)

3D Multiplayer Racing Game (TURBO RACE) built with React Three Fiber. Features:
- **Multiplayer**: 2-player online races via WebSocket rooms with 6-char room codes
- **Car customization**: 4 styles (Formula, Muscle, Buggy, Van) + full color picker per player
- **Track options**: Classic oval or random procedural track (seeded PRNG)
- **Car physics**: WASD/arrow controls, speed boost pads, soft boundary push (no barriers)
- **Lap system**: 3 laps, finish line detection via normal dot product
- **HUD**: Speed, lap, time, best lap, boost indicator
- **Opponent car**: Smooth interpolated position, rendered with opponent's color/style
- **Auto-reconnect**: WebSocket client with exponential backoff reconnection

Key files:
- `src/pages/RacingGame.tsx` — main state machine (menu/customize/lobby/racing/finished)
- `src/components/GameScene.tsx` — Three.js Canvas, scene lights, player + opponent cars
- `src/components/Car.tsx` — local car physics, boost, lap detection, position broadcast
- `src/components/CarBody.tsx` — 4 car style meshes, color darkening utility
- `src/components/OpponentCar.tsx` — opponent car with lerped network positions
- `src/components/Track.tsx` — track mesh, rumble strips, boost pads, buildings, trees
- `src/components/HUD.tsx` — heads-up display overlay
- `src/lib/gameSocket.ts` — WebSocket client singleton with auto-reconnect
- `src/lib/trackGenerator.ts` — default oval + seeded random track generation
- `src/lib/carStyles.ts` — car style metadata
- `src/types/game.ts` — shared GameState type

Dependencies: `@react-three/fiber`, `@react-three/drei`, `three`, `@types/three`

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
