import { useCallback, useEffect, useState } from "react";
import { CircleDashed, MessageCircle, Settings, Star, WifiOff } from "lucide-react";
import JoinScreen from "./components/auth/JoinScreen";
import CallOverlay from "./components/call/CallOverlay";
import ChatWindow from "./components/chat/ChatWindow";
import Avatar from "./components/common/Avatar";
import { ConfirmHost } from "./components/common/confirm";
import Toasts from "./components/common/Toasts";
import Pingy from "./components/mascot/Pingy";
import PingyBird from "./components/mascot/PingyBird";
import ChatsPanel from "./components/panels/ChatsPanel";
import InfoPanel from "./components/panels/InfoPanel";
import NewChatPanel from "./components/panels/NewChatPanel";
import SearchPanel from "./components/panels/SearchPanel";
import SettingsPanel from "./components/panels/SettingsPanel";
import StarredPanel from "./components/panels/StarredPanel";
import StatusPanel from "./components/status/StatusPanel";
import { clearInvite, readInvite } from "./lib/rooms";
import { cn } from "./lib/utils";
import { forgetDevice, joinRoom, leaveAllRooms, loadConfig, startEngine, stopEngine } from "./state/engine";
import { setPrefs, usePrefs } from "./state/preferences";
import { attempt, isMuted, toast, useChat, useMe, useStore } from "./state/store";

const readSession = () => {
  try {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user"));
    return token && user?._id ? { token, user } : null;
  } catch {
    return null;
  }
};

const NAV = [
  ["chats", "Chats", MessageCircle],
  ["status", "Status", CircleDashed],
  ["starred", "Starred", Star],
  ["settings", "Settings", Settings],
];

function Offline() {
  const connected = useStore((s) => s.connected);
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Ignore the blip while connecting
    const timer = setTimeout(() => setShow(!connected), connected ? 0 : 2000);
    return () => clearTimeout(timer);
  }, [connected]);
  if (!show || connected) return null;
  return (
    <p role="status" className="flex items-center gap-3 px-4 py-3 bg-bar text-sm">
      <WifiOff className="w-5 h-5 text-dim shrink-0" />
      <span>Reconnecting…<span className="block text-xs text-dim">Messages you send now go out once you're back.</span></span>
    </p>
  );
}

function Shell({ onLeave }) {
  const me = useMe();
  const selectedId = useStore((s) => s.selectedId);
  const chat = useChat(selectedId);
  const unread = useStore((s) => Object.values(s.chats).filter((c) => !c.archived && !isMuted(c) && (c.unreadCount || c.markedUnread)).length);
  const newStatus = useStore((s) => s.statuses.some((x) => !x.viewed));
  const synced = useStore((s) => s.synced);
  const { pingy } = usePrefs();
  const [panel, setPanel] = useState("chats");
  const [side, setSide] = useState(null); // "info" | "search"

  useEffect(() => {
    document.title = unread ? `(${unread}) Ping` : "Ping";
  }, [unread]);

  // Opened an invite link while already on Ping
  useEffect(() => {
    const invite = synced && readInvite();
    if (!invite) return;
    clearInvite();
    attempt(joinRoom(invite));
  }, [synced]);

  const left = {
    chats: <ChatsPanel onNew={() => setPanel("new")} onArchived={() => setPanel("archived")} />,
    archived: <ChatsPanel archived onBack={() => setPanel("chats")} />,
    new: <NewChatPanel onBack={() => setPanel("chats")} />,
    status: <StatusPanel />,
    starred: <StarredPanel />,
    settings: <SettingsPanel onLeave={onLeave} />,
  }[panel];
  const active = ["new", "archived"].includes(panel) ? "chats" : panel;
  const toggleSide = (name) => setSide(side === name ? null : name);

  return (
    <div className="h-full flex md:gap-3 md:p-3 overflow-hidden">
      <div className={cn("h-full flex flex-col-reverse md:flex-row md:gap-3 w-full md:w-auto shrink-0", chat && "hidden md:flex")}>
        <nav aria-label="Main" className="flex md:flex-col justify-around md:justify-start gap-1 p-2 bg-bar md:bg-transparent md:p-0 md:w-16 shrink-0 items-center">
          {NAV.map(([key, label, Icon]) => (
            <button key={key} type="button" title={label} aria-label={label} aria-current={active === key ? "page" : undefined} onClick={() => setPanel(key)} className={cn("relative w-16 h-13 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-dim hover:bg-field", active === key && "bg-brand text-on-brand hover:bg-brand", key === "settings" && "md:mt-auto")}>
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{label}</span>
              {key === "chats" && unread > 0 && <span className="absolute top-0.5 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-app text-[11px] font-semibold grid place-items-center">{unread}</span>}
              {key === "status" && newStatus && <span className="absolute top-1.5 right-4 w-2 h-2 rounded-full bg-danger" />}
            </button>
          ))}
          <button type="button" aria-label="My profile" title="My profile" onClick={() => setPanel("settings")} className="hidden md:block mt-1 rounded-xl"><Avatar src={me.avatar} name={me.displayName} size={34} /></button>
        </nav>
        <div className="flex-1 min-h-0 md:h-full w-full md:w-[340px] lg:w-[380px] flex flex-col bg-panel overflow-hidden md:rounded-3xl md:border border-line">
          <Offline />
          {left}
        </div>
      </div>

      <main className={cn("relative flex-1 min-w-0 h-full overflow-hidden md:rounded-3xl md:border border-line", chat ? "flex" : "hidden md:flex")}>
        {chat ? (
          <>
            <ChatWindow key={chat._id} chat={chat} infoOpen={side === "info"} onInfo={() => toggleSide("info")} onSearch={() => toggleSide("search")} />
            {side === "info" && <InfoPanel key={`info${chat._id}`} chat={chat} onClose={() => setSide(null)} />}
            {side === "search" && <SearchPanel key={`search${chat._id}`} chat={chat} onClose={() => setSide(null)} />}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-bar dot-grid">
            <PingyBird size={120} />
            <h2 className="text-2xl mt-6 mb-2">Pick a room to start pinging</h2>
            <p className="text-sm text-dim max-w-sm">Choose a conversation on the left, or join another room.</p>
          </div>
        )}
      </main>

      {pingy && (
        <Pingy
          className={chat ? "hidden md:block" : ""}
          name={me.displayName?.split(" ")[0]}
          onHide={() => {
            setPrefs({ pingy: false });
            toast("Bring Pingy back any time in Settings");
          }}
        />
      )}
      <CallOverlay />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const running = useStore((s) => Boolean(s.me));

  const enter = useCallback((next) => {
    localStorage.setItem("token", next.token);
    localStorage.setItem("user", JSON.stringify(next.user));
    clearInvite();
    setSession(next);
  }, []);
  const signOut = useCallback(async () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    stopEngine();
    setSession(null);
    await forgetDevice();
  }, []);

  const leave = useCallback(async () => {
    await leaveAllRooms();
    await signOut();
  }, [signOut]);

  useEffect(() => {
    loadConfig();
  }, []);
  useEffect(() => {
    if (!session) return;
    startEngine({ ...session, signOut });
    // Joining or leaving in another tab applies here too
    const onStorage = (e) => e.key === "token" && window.location.reload();
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      stopEngine();
    };
  }, [session, signOut]);

  return (
    <>
      {!session ? <JoinScreen onJoin={enter} /> : running && <Shell onLeave={leave} />}
      <ConfirmHost />
      <Toasts />
    </>
  );
}
