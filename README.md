# Pump Cemetery // Coin Garden

Interactive 3D Solana memecoin cemetery and coin garden built with **TanStack Start**, **React Three Fiber**, **TypeScript**, **Bun**, **Drizzle ORM**, and **Supabase** — explore rugged and dormant Pump.fun tokens as gravestones, hold funerals, and plant persistent flowers in PostgreSQL.

## Core Features
- **3D Cemetery & Coin Garden World:** Navigate an interactive 3D scene (src/game/scene/World.tsx) with custom coin textures, gravestones, and movable camera/player controls.
- **Graveyard vs. Garden Classification:** Evaluates token lifecycles, graduation progress, liquidity health, and dormancy rules.
- **Grave Cards, Funerals & Flowers:** Inspect token stats in GraveCard, trigger FuneralDialog, and plant persistent grave flowers backed by Drizzle migrations and Supabase.
- **Real-Time Market & RPC Data:** Integrates Solana RPC and market telemetry with clean server/client Supabase helpers.

## Tech Stack
- **Framework & Runtime:** TanStack Start, React, TypeScript, Vite, Bun
- **3D Graphics:** Three.js, React Three Fiber
- **Database & Backend:** PostgreSQL, Drizzle ORM, Supabase
- **Styling & UI:** Tailwind CSS, shadcn/ui

## Quick Start
``bash
git clone [https://github.com/Amir-11/pump-cemetery-coin-garden.git](https://github.com/Amir-11/pump-cemetery-coin-garden.git)
cd pump-cemetery-coin-garden
bun install
cp .env.example .env
bun run dev
``
