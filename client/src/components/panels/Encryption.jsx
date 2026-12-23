import { useEffect, useState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { isEncrypted, safetyCodeFor } from "@/state/keys";

export default function Encryption({ chat, name, isSelf }) {
  const on = isEncrypted(chat);
  const direct = on && !chat.isGroup && !isSelf;
  const [code, setCode] = useState("");
  useEffect(() => {
    if (!direct) return;
    let cancelled = false;
    safetyCodeFor(chat).then((c) => !cancelled && setCode(c), (err) => !cancelled && setCode(err.message));
    return () => {
      cancelled = true;
    };
  }, [chat, direct]);
  const Icon = on ? Lock : LockOpen;
  return (
    <section className="border-t-8 border-app px-5 py-4 flex gap-4">
      <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${on ? "text-brand" : "text-dim"}`} />
      <div className="text-sm min-w-0">
        <h3>{on ? "End-to-end encrypted" : "Not end-to-end encrypted"}</h3>
        <p className="text-xs text-dim mt-0.5">
          {!on
            ? "Whoever runs this Ping server could read these messages."
            : chat.isGroup
              ? "Only people with the invite link can read messages and open files. Share the link with care."
              : "Only the two of you can read messages and open files."}
        </p>
        {direct && code && (
          <>
            <p className="font-mono text-[13px] mt-3 leading-6 wrap-anywhere">{code}</p>
            <p className="text-xs text-dim mt-1">Compare this safety code with {name}, in person or on a call. If it matches, nobody is listening in.</p>
          </>
        )}
      </div>
    </section>
  );
}
