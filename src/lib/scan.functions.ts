import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { DEFAULT_RPCS, WALLET_RE, scanWallet, type ScanResult } from "@/game/sim/scan";

export type ScanResponse = ({ ok: true } & ScanResult) | { ok: false; error: string };

/** Scans a public wallet through free public endpoints. Public data only; no sign-in needed. */
export const scanWalletFn = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ address: z.string().regex(WALLET_RE) }).parse(d))
  .handler(async ({ data }): Promise<ScanResponse> => {
    try {
      const result = await scanWallet(data.address, DEFAULT_RPCS);
      return { ok: true, ...result };
    } catch (e) {
      console.error("wallet scan failed", e);
      return { ok: false, error: "unavailable" };
    }
  });
