# Pump Cemetery // Coin Garden

Real-time Solana token lifecycle intelligence dashboard tracking **Pump.fun** launches — separating surviving graduates ("Coin Garden") from rugged, abandoned, and liquidity-drained tokens ("Pump Cemetery").

## Core Features

- **Graveyard vs. Garden Classification:** Automatically categorizes tokens based on bonding curve progress, Raydium/PumpSwap graduation status, 24h volume decay, and liquidity health.
- **On-Chain Telemetry & Market Data:** Aggregates live market caps, price action, holder concentration, and top-10 wallet distribution via Solana RPC and DexScreener APIs.
- **Rug & Dormancy Detection:** Flags dead liquidity pools, dev-dump patterns, and inactive contracts in real time.
- **High-Contrast Dark Terminal UI:** Built for rapid scanning with zero clutter and instant filtering.

## Tech Stack

- **Language:** TypeScript
- **Frontend:** React / Vite / Tailwind CSS
- **Data & RPC:** Solana Web3 / Mainnet RPC, DexScreener API

## Quick Start

``bash
git clone [https://github.com/Amir-11/pump-cemetery-coin-garden.git](https://github.com/Amir-11/pump-cemetery-coin-garden.git)
cd pump-cemetery-coin-garden
npm install
cp .env.example .env
npm run dev
``