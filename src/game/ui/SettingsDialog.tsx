import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Props = { open: boolean; rpc: string; onClose: () => void; onSave: (rpc: string) => void };

export function SettingsDialog({ open, rpc, onClose, onSave }: Props) {
  const [value, setValue] = useState(rpc);
  useEffect(() => {
    if (open) setValue(rpc);
  }, [open, rpc]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (v) {
      let ok = false;
      try {
        ok = new URL(v).protocol === "https:";
      } catch {
        ok = false;
      }
      if (!ok) {
        toast.error("Enter a full https:// RPC address");
        return;
      }
    }
    onSave(v);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Settings</DialogTitle>
          <DialogDescription>
            Wallets are scanned through free public Solana endpoints. If scans fail or are slow, use your own RPC address. It is
            kept on this device only.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3">
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Custom RPC address (optional)</span>
            <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://your-rpc.example.com" />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setValue("")}>
              Clear
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
