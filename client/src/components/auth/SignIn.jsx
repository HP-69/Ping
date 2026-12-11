import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import PingyBird from "@/components/mascot/PingyBird";
import { playPing } from "@/components/mascot/pingSound";
import { Button } from "@/components/common/Modal";
import { api } from "@/lib/api";
import { attempt, toast, useStore } from "@/state/store";

const hasGoogle = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

export default function SignIn({ onSignIn }) {
  const devLogin = useStore((s) => s.config.devLogin);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinging, setPinging] = useState(false);

  const signIn = async (path, body) => {
    setBusy(true);
    const session = await attempt(api("POST", path, body));
    setBusy(false);
    if (session) onSignIn(session);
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
        <p className="mt-2 mb-8 text-sm text-dim">Messages, voice notes, calls and groups with the people you know.</p>
        {hasGoogle ? (
          <div className="flex justify-center min-h-11">
            <GoogleLogin onSuccess={({ credential }) => signIn("/auth/google", { credential })} onError={() => toast("Google sign-in failed", "error")} shape="pill" size="large" />
          </div>
        ) : (
          !devLogin && <p className="text-sm text-danger">Google sign-in isn't set up. Add VITE_GOOGLE_CLIENT_ID to client/.env.</p>
        )}
        {devLogin && (
          <form className="mt-6 pt-6 border-t border-line flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) signIn("/auth/dev-login", { name: name.trim() }); }}>
            <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} aria-label="Test account name" placeholder="Test account name" className="flex-1 min-w-0 h-10 px-4 rounded-full bg-field text-sm outline-none" />
            <Button type="submit" disabled={busy || !name.trim()}>Go</Button>
          </form>
        )}
      </div>
    </main>
  );
}
