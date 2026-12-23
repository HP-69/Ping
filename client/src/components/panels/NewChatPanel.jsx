import { useState } from "react";
import { ArrowRight, Camera, Check, Hash, Plus, Users } from "lucide-react";
import Avatar from "@/components/common/Avatar";
import RoomForm from "@/components/rooms/RoomForm";
import RoomList from "@/components/rooms/RoomList";
import { makeAvatar, pickFiles } from "@/lib/media";
import { parseRoomInput } from "@/lib/rooms";
import { createGroup, joinRoom, openChatWith } from "@/state/engine";
import { attempt } from "@/state/store";
import PanelHeader, { Row } from "./PanelHeader";
import PeoplePicker from "./PeoplePicker";

const fab = "self-center m-4 w-12 h-12 rounded-full bg-brand text-on-brand grid place-items-center shadow-lg disabled:opacity-40 shrink-0";

function NewGroup({ onBack, onDone }) {
  const [step, setStep] = useState("members");
  const [members, setMembers] = useState([]);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState(null); // { blob, url }
  const [busy, setBusy] = useState(false);

  const choosePhoto = async () => {
    const [file] = await pickFiles({ accept: "image/*" });
    if (!file) return;
    const blob = await attempt(makeAvatar(file));
    if (blob) setPhoto({ blob, url: URL.createObjectURL(blob) });
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const ok = await attempt(createGroup({ name: name.trim(), members, avatar: photo?.blob }).then(() => true));
    setBusy(false);
    if (ok) onDone();
  };

  if (step === "members") {
    return (
      <>
        <PanelHeader title="Add group members" onBack={onBack} />
        <PeoplePicker picked={members} onChange={setMembers} />
        {members.length > 0 && <button type="button" aria-label="Next" onClick={() => setStep("details")} className={fab}><ArrowRight className="w-6 h-6" /></button>}
      </>
    );
  }
  return (
    <form onSubmit={submit} className="flex-1 flex flex-col">
      <PanelHeader title="New group" onBack={() => setStep("members")} />
      <button type="button" onClick={choosePhoto} aria-label="Add group photo" className="self-center mt-6 w-32 h-32 rounded-full overflow-hidden bg-field text-dim grid place-items-center text-xs">
        {photo ? <img src={photo.url} alt="" className="w-full h-full object-cover" /> : <span className="grid justify-items-center gap-2"><Camera className="w-7 h-7" />Add photo</span>}
      </button>
      <label className="px-6 pt-8 text-sm text-brand">
        Group name
        <input autoFocus value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className="mt-1 w-full py-2 bg-transparent border-b-2 border-line focus:border-brand outline-none text-ink text-base" />
      </label>
      <p className="px-6 pt-4 text-sm text-dim">{members.length + 1} members, including you</p>
      <button type="submit" aria-label="Create group" disabled={!name.trim() || busy} className={fab}><Check className="w-6 h-6" /></button>
    </form>
  );
}

function JoinRoom({ onBack, onDone }) {
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);
  const join = async (target) => {
    if (busy) return;
    setBusy(true);
    const joined = await attempt(joinRoom(target));
    setBusy(false);
    if (joined) onDone();
  };
  const submit = (e) => {
    e.preventDefault();
    if (room.trim()) join(parseRoomInput(room));
  };
  return (
    <form onSubmit={submit} className="flex-1 min-h-0 overflow-y-auto scroll-slim flex flex-col">
      <PanelHeader title="Join a room" onBack={onBack} />
      <label className="px-6 pt-4 text-sm text-brand">
        Room name or invite link
        <input autoFocus value={room} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => setRoom(e.target.value)} className="mt-1 w-full py-2 bg-transparent border-b-2 border-line focus:border-brand outline-none text-ink text-base" />
      </label>
      <button type="submit" aria-label="Join room" disabled={!room.trim() || busy} className={fab}><ArrowRight className="w-6 h-6" /></button>
      <RoomList onPick={(name) => join({ room: name })} disabled={busy} />
    </form>
  );
}

function CreateRoom({ onBack, onDone }) {
  const [busy, setBusy] = useState(false);
  const create = async (room) => {
    setBusy(true);
    const created = await attempt(joinRoom(room));
    setBusy(false);
    if (created) onDone();
  };
  return (
    <>
      <PanelHeader title="Create a room" onBack={onBack} />
      <div className="flex-1 overflow-y-auto scroll-slim px-5 pt-2 pb-5"><RoomForm busy={busy} onCreate={create} /></div>
    </>
  );
}

const rowIcon = "w-11 h-11 rounded-full bg-brand text-on-brand grid place-items-center";

export default function NewChatPanel({ onBack }) {
  const [step, setStep] = useState(null); // "join" | "create" | "group"
  if (step === "join") return <JoinRoom onBack={() => setStep(null)} onDone={onBack} />;
  if (step === "create") return <CreateRoom onBack={() => setStep(null)} onDone={onBack} />;
  if (step === "group") return <NewGroup onBack={() => setStep(null)} onDone={onBack} />;
  return (
    <>
      <PanelHeader title="New chat" onBack={onBack} />
      <PeoplePicker includeSelf onPick={async (id) => (await attempt(openChatWith(id))) && onBack()}>
        <Row avatar={<span className={rowIcon}><Hash className="w-5 h-5" /></span>} title="Join a room" subtitle="With its name or an invite link" onClick={() => setStep("join")} />
        <Row avatar={<span className={rowIcon}><Plus className="w-5 h-5" /></span>} title="Create a room" subtitle="Open, or end-to-end encrypted" onClick={() => setStep("create")} />
        <Row avatar={<span className={rowIcon}><Users className="w-5 h-5" /></span>} title="New private group" subtitle="Only people you add. Not end-to-end encrypted" onClick={() => setStep("group")} />
        <h2 className="px-4 pt-3 pb-1 text-sm text-brand">People in your rooms</h2>
      </PeoplePicker>
    </>
  );
}
