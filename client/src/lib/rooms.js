import { toast } from "@/state/store";

export const roomLink = (chat) => `${window.location.origin}/?room=${encodeURIComponent(chat.room)}`;

// The room named in an invite link, if this page was opened from one
export const invitedRoom = () => new URLSearchParams(window.location.search).get("room")?.trim().slice(0, 40) || "";

export const clearInvite = () => {
  if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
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
