import { useState } from "react";
import { Lock } from "lucide-react";
import PingyBird from "@/components/mascot/PingyBird";
import { playPing } from "@/components/mascot/pingSound";
import { Button } from "@/components/common/Modal";
import { fieldClass } from "@/components/rooms/fields";
import RoomForm from "@/components/rooms/RoomForm";
import RoomList from "@/components/rooms/RoomList";
import { api } from "@/lib/api";
import { canEncrypt, newIdentity } from "@/lib/crypto";
import { parseRoomInput, readInvite } from "@/lib/rooms";
import { cn } from "@/lib/utils";
import { roomRequest, saveIdentity, saveRoomSecret } from "@/state/keys";
import { attempt } from "@/state/store";

const TABS = [["join", "Join a room"], ["create", "Create a room"]];

const enterRoom = async (name, room) => {
  const identity = canEncrypt ? await newIdentity() : null;
  const request = await roomRequest(room);
  const session = await api("POST", "/auth/join", { ...request, name, publicKey: identity?.publicKey });
  if (identity) saveIdentity(identity);
  if (room.secret) saveRoomSecret(session.roomId, room.secret);
  return session;
};

export default function JoinScreen({ onJoin }) {
  const [invite] = useState(readInvite);
  const [tab, setTab] = useState("join");
  const [name, setName] = useState("");
  const [room, setRoom] = useState(invite?.room || "");
  const [busy, setBusy] = useState(false);
  const [pinging, setPinging] = useState(false);
  const ready = Boolean(name.trim());

  const enter = async (target) => {
    if (busy || !ready) return;
    setBusy(true);
    const session = await attempt(enterRoom(name.trim(), target));
    setBusy(false);
    if (session) onJoin(session);
  };
  const submit = (e) => {
    e.preventDefault();
    if (!room.trim()) return;
    enter(invite && room === invite.room ? invite : parseRoomInput(room));
  };
  const ping = () => {
    playPing();
    setPinging(true);
    setTimeout(() => setPinging(false), 800);
  };

  const nameField = (
    <label className="block text-sm text-dim">
      Your name
      <input autoFocus required value={name} maxLength={50} autoComplete="nickname" onChange={(e) => setName(e.target.value)} className={fieldClass} />
    </label>
  );

  return (
    <main className="h-full overflow-y-auto grid place-items-center bg-app p-4">
      <div className="w-full max-w-md rounded-2xl bg-panel border border-line p-6 sm:p-8 text-center shadow-xl">
        <button type="button" onClick={ping} aria-label="Ping" className="rounded-full"><PingyBird size={88} pinging={pinging} /></button>
        <h1 className="mt-3 text-3xl font-semibold">Ping</h1>
        <p className="mt-2 mb-6 text-sm text-dim">Real-time chat: pick a name, join a room, start talking. No sign-up.</p>
        <div role="tablist" className="flex gap-1 p-1 mb-5 rounded-full bg-bar">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn("flex-1 h-9 rounded-full text-sm font-medium", tab === key ? "bg-brand text-on-brand" : "text-dim hover:text-ink")}>{label}</button>
          ))}
        </div>
        {tab === "create" ? (
          <RoomForm busy={busy} disabled={!ready} onCreate={enter}>{nameField}</RoomForm>
        ) : (
          <>
            <form onSubmit={submit} className="space-y-4 text-left">
              {nameField}
              <label className="block text-sm text-dim">
                Room name or invite link
                <input required value={room} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="e.g. lobby" onChange={(e) => setRoom(e.target.value)} className={fieldClass} />
              </label>
              {invite && room === invite.room && (
                <p className="flex items-center gap-2 text-xs text-dim">
                  {invite.secret && <Lock className="w-3.5 h-3.5 text-brand shrink-0" />}
                  You were invited to this {invite.secret ? "end-to-end encrypted " : ""}room.
                </p>
              )}
              <Button type="submit" disabled={busy || !ready || !room.trim()} className="w-full h-11">Join room</Button>
            </form>
            {!invite && <div className="-mx-4 mt-3"><RoomList onPick={(picked) => (ready ? enter({ room: picked }) : setRoom(picked))} disabled={busy} /></div>}
          </>
        )}
      </div>
    </main>
  );
}
