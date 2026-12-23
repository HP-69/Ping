import { useState } from "react";
import PingyBird from "@/components/mascot/PingyBird";
import { playPing } from "@/components/mascot/pingSound";
import { Button } from "@/components/common/Modal";
import { api } from "@/lib/api";
import { invitedRoom } from "@/lib/rooms";
import { attempt } from "@/state/store";

const input = "mt-1 block w-full h-11 px-4 rounded-full bg-field text-ink text-base outline-none focus-visible:outline-2 focus-visible:outline-brand";

export default function JoinScreen({ onJoin }) {
  const [name, setName] = useState("");
  const [room, setRoom] = useState(invitedRoom);
  const [invited] = useState(Boolean(room));
  const [busy, setBusy] = useState(false);
  const [pinging, setPinging] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !name.trim() || !room.trim()) return;
    setBusy(true);
    const session = await attempt(api("POST", "/auth/join", { name: name.trim(), room: room.trim() }));
    setBusy(false);
    if (session) onJoin(session);
  };
  const ping = () => {
    playPing();
    setPinging(true);
    setTimeout(() => setPinging(false), 800);
  };

  return (
    <main className="h-full overflow-y-auto grid place-items-center bg-app p-4">
      <div className="w-full max-w-sm rounded-2xl bg-panel border border-line p-8 text-center shadow-xl">
        <button type="button" onClick={ping} aria-label="Ping" className="rounded-full"><PingyBird size={110} pinging={pinging} /></button>
        <h1 className="mt-4 text-3xl font-semibold">Ping</h1>
        <p className="mt-2 mb-8 text-sm text-dim">Real-time chat: pick a name, join a room, start talking. No sign-up.</p>
        <form onSubmit={submit} className="space-y-4 text-left">
          <label className="block text-sm text-dim">
            Your name
            <input autoFocus required value={name} maxLength={50} autoComplete="nickname" onChange={(e) => setName(e.target.value)} className={input} />
          </label>
          <label className="block text-sm text-dim">
            Room
            <input required value={room} maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="e.g. lobby" onChange={(e) => setRoom(e.target.value)} className={input} />
          </label>
          <Button type="submit" disabled={busy || !name.trim() || !room.trim()} className="w-full h-11">Join room</Button>
        </form>
        <p className="mt-4 text-xs text-dim">
          {invited ? "You were invited to this room." : "New room names open a new room."} Anyone who knows a room's name can join it.
        </p>
      </div>
    </main>
  );
}
