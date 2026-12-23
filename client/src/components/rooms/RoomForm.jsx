import { useState } from "react";
import { Globe, Lock } from "lucide-react";
import { Button } from "@/components/common/Modal";
import { Switch } from "@/components/panels/PanelHeader";
import { canEncrypt, newRoomSecret } from "@/lib/crypto";
import { cn } from "@/lib/utils";
import { fieldClass } from "./fields";

const KINDS = [
  ["open", Globe, "Open", "Anyone who knows the room's name can join"],
  ["encrypted", Lock, "Encrypted", "Only people with your invite link can join. Messages and files are end-to-end encrypted"],
];

// `onCreate` receives what joinRoom() and the join screen need to open a room
export default function RoomForm({ busy, disabled, onCreate, children }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState("open");
  const [listed, setListed] = useState(false);
  const encrypted = kind === "encrypted";

  const submit = (e) => {
    e.preventDefault();
    if (busy || disabled || !name.trim()) return;
    onCreate({
      create: true,
      room: name.trim(),
      description: description.trim(),
      listed: listed && !encrypted,
      secret: encrypted ? newRoomSecret() : undefined,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4 text-left">
      {children}
      <label className="block text-sm text-dim">
        Room name
        <input required value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} className={fieldClass} />
      </label>
      <label className="block text-sm text-dim">
        What is it about? (optional)
        <input value={description} maxLength={200} autoComplete="off" onChange={(e) => setDescription(e.target.value)} className={fieldClass} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm text-dim mb-1">Who can join</legend>
        {KINDS.map(([value, Icon, label, hint]) => {
          const off = value === "encrypted" && !canEncrypt;
          return (
            <label key={value} className={cn("flex items-start gap-3 p-3 rounded-2xl border cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand", kind === value ? "border-brand bg-brand/10" : "border-line hover:bg-bar", off && "opacity-50 cursor-not-allowed")}>
              <input type="radio" name="kind" value={value} checked={kind === value} disabled={off} onChange={() => setKind(value)} className="sr-only" />
              <Icon className={cn("w-5 h-5 mt-0.5 shrink-0", kind === value ? "text-brand" : "text-dim")} />
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-dim mt-0.5">{off ? "Needs a secure (HTTPS) connection" : hint}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {!encrypted && <div className="-mx-5"><Switch label="Show in the room list" hint="Everyone on Ping can find it" checked={listed} onChange={setListed} /></div>}
      {encrypted && <p className="text-xs text-dim">The server still sees the room&apos;s name, description and members. If everyone loses the link, nobody new can get in.</p>}
      <Button type="submit" disabled={busy || disabled || !name.trim()} className="w-full h-11">Create room</Button>
    </form>
  );
}
