import { input } from "../player";

function Pad({ label, name, on, off }: { label: string; name: string; on: () => void; off: () => void }) {
  return (
    <button
      type="button"
      aria-label={name}
      className="hud-panel flex size-14 touch-none select-none items-center justify-center text-xl text-foreground transition-colors active:bg-primary active:text-primary-foreground"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        on();
      }}
      onPointerUp={off}
      onPointerCancel={off}
      onLostPointerCapture={off}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}

/** On-screen arrows: up and down walk, left and right turn. */
export function MoveControls() {
  const stopFwd = () => {
    input.btnFwd = 0;
  };
  const stopTurn = () => {
    input.btnTurn = 0;
  };
  return (
    <div className="pointer-events-auto fixed bottom-4 left-4 z-20 grid grid-cols-3 gap-1.5">
      <span />
      <Pad label="▲" name="Walk forward" on={() => (input.btnFwd = 1)} off={stopFwd} />
      <span />
      <Pad label="◀" name="Turn left" on={() => (input.btnTurn = 1)} off={stopTurn} />
      <Pad label="▼" name="Walk backward" on={() => (input.btnFwd = -1)} off={stopFwd} />
      <Pad label="▶" name="Turn right" on={() => (input.btnTurn = -1)} off={stopTurn} />
    </div>
  );
}
