import { roomSecret } from "@/state/keys";
import { toast } from "@/state/store";

// Browsers never send the part after "#" to a server, so the secret of an
// encrypted room only reaches people who are given the link.
export const roomLink = (chat) => {
  const secret = roomSecret(chat._id);
  return `${window.location.origin}/?room=${encodeURIComponent(chat.room)}${secret ? `#${secret}` : ""}`;
};

const fromUrl = (url) => ({
  room: url.searchParams.get("room")?.trim() || "",
  secret: url.hash.slice(1) || undefined,
});

// The invite link this page was opened from, if any
export const readInvite = () => {
  const invite = fromUrl(new URL(window.location.href));
  return invite.room ? invite : null;
};

// People paste whole links where a room name is asked for
export const parseRoomInput = (text) => {
  const value = text.trim();
  if (/^https?:\/\//i.test(value) && URL.canParse(value)) {
    const invite = fromUrl(new URL(value));
    if (invite.room) return invite;
  }
  return { room: value };
};

export const clearInvite = () => {
  const { search, hash, pathname } = window.location;
  if (search || hash) window.history.replaceState(null, "", pathname);
};

export const copyRoomLink = async (chat) => {
  const link = roomLink(chat);
  try {
    await navigator.clipboard.writeText(link);
    toast("Invite link copied");
  } catch {
    toast(link); // no clipboard access without HTTPS
  }
};
