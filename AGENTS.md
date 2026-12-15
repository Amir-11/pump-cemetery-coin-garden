<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- 3D world lives in `src/game/`: `sim/` is plain TypeScript (rules, layout, collision, wallet scan, mock data) with no React or three.js imports; `scene/` only draws it; `ui/` is the HUD. Why: rules stay unit-testable (`src/test/cemetery-rules.test.ts`).
- Per-frame state (player pose, input) lives in `src/game/player.ts`, mutated in `useFrame`; never in React state. Why: a state setter per frame re-renders the whole scene.
- Graves, fences and trees are instanced meshes and each cemetery shows one section at a time (`GRAVES_PER_SECTION`). Why: wallets can hold thousands of dead coins.
- `/` is an `ssr: false` route. Why: the canvas and its browser APIs cannot render on the server.
- Wallet scans go through `scanWallet` (`sim/scan.ts`): the server function uses public RPCs; a user's custom RPC is called from the browser only. Why: the server never fetches a user-supplied URL.
- Flower counts are shared data in the `grave_flowers` table, written only through the `leave_flower` database function. Why: visitors may add one flower but never edit counts.
- Named trader cemeteries and demo wallets are generated mock data (`sim/mock.ts`), not real holdings.
