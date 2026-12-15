import { createFileRoute } from "@tanstack/react-router";

import { isAllowedImageUrl } from "@/game/sim/images";

const MAX_BYTES = 2_000_000;

/**
 * Same-origin copy of a coin image so the 3D scene and the funeral card can draw it
 * (the image hosts send no cross-origin headers). Only the known coin-image hosts are fetched.
 */
export const Route = createFileRoute("/api/coin-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("u") ?? "";
        if (!isAllowedImageUrl(target)) return new Response("Not allowed", { status: 400 });
        try {
          const upstream = await fetch(target, { signal: AbortSignal.timeout(8000), redirect: "error" });
          const type = upstream.headers.get("content-type") ?? "";
          if (!upstream.ok || !type.startsWith("image/") || type.includes("svg")) {
            return new Response("Not found", { status: 404 });
          }
          const bytes = await upstream.arrayBuffer();
          if (bytes.byteLength > MAX_BYTES) return new Response("Too large", { status: 413 });
          return new Response(bytes, {
            headers: {
              "content-type": type,
              "cache-control": "public, max-age=86400",
              "x-content-type-options": "nosniff",
            },
          });
        } catch {
          return new Response("Unavailable", { status: 502 });
        }
      },
    },
  },
});
