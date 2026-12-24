import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { listTime, preview } from "@/lib/format";
import { fetchMessages, selectChat } from "@/state/engine";
import { chatTitle, nameOf, useMe, useStore } from "@/state/store";
import PanelHeader, { Row } from "./PanelHeader";

export default function StarredPanel() {
  const chats = useStore((s) => s.chats);
  const users = useStore((s) => s.users);
  const me = useMe();
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchMessages("/message/starred").then(
      (found) => !cancelled && setList(found),
      () => !cancelled && setFailed(true)
    );
    return () => {
      cancelled = true;
    };
  }, [tries]);
  const retry = () => {
    setFailed(false);
    setTries(tries + 1);
  };
  return (
    <>
      <PanelHeader title="Starred messages" />
      <div className="flex-1 overflow-y-auto scroll-slim">
        {list?.map((m) => chats[m.chatId] && (
          <Row
            key={m._id}
            title={`${nameOf(m.sender)} · ${chatTitle(chats[m.chatId], users, me)}`}
            subtitle={preview(m, { nameOf, meId: me._id })}
            end={<span className="text-xs text-dim self-start">{listTime(m.createdAt)}</span>}
            onClick={() => selectChat(m.chatId, m._id)}
          />
        ))}
        {!list && !failed && <Loader2 className="w-6 h-6 mx-auto my-8 animate-spin text-dim" aria-label="Loading starred messages" />}
        {failed && (
          <div role="alert" className="px-8 py-12 text-sm text-dim text-center">
            <p className="mb-2">Couldn&apos;t load starred messages.</p>
            <button type="button" onClick={retry} className="text-brand font-medium">Try again</button>
          </div>
        )}
        {list?.length === 0 && <p className="px-8 py-12 text-sm text-dim text-center">Star a message to find it here later.</p>}
      </div>
    </>
  );
}
