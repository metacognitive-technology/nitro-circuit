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

3D Racing Game built with React Three Fiber. Features:
- Oval racing track with CatmullRom curve geometry and barriers
- Red racing car with keyboard controls (WASD / Arrow keys)
- 4 speed boost pads on the track (yellow pads)
- Lap counter (3 laps to finish)
- HUD with speed, lap time, total time, and best lap
- Follow camera
- Start screen and race-complete screen

Key files:
- `src/pages/RacingGame.tsx` — main game state and layout
- `src/components/GameScene.tsx` — Three.js scene (lighting, fog, stars)
- `src/components/Car.tsx` — car physics, controls, boost, lap detection
- `src/components/Track.tsx` — track mesh, barriers, boost pads, decorations
- `src/components/HUD.tsx` — heads-up display overlay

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
