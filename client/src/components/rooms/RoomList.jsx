import { useEffect, useState } from "react";
import { Hash } from "lucide-react";
import { Row } from "@/components/panels/PanelHeader";
import { api } from "@/lib/api";

// Rooms whose creators chose to be found
export default function RoomList({ onPick, disabled }) {
  const [rooms, setRooms] = useState([]);
  useEffect(() => {
    let cancelled = false;
    const load = () => api("GET", "/rooms").then((list) => !cancelled && setRooms(list), () => {});
    load();
    const timer = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);
  if (!rooms.length) return null;
  return (
    <section aria-label="Rooms you can join" className="text-left">
      <h2 className="px-4 pt-3 pb-1 text-sm text-brand">Rooms you can join</h2>
      {rooms.map((r) => (
        <Row
          key={r.name}
          disabled={disabled}
          avatar={<span className="w-10 h-10 rounded-[32%] bg-field text-dim grid place-items-center shrink-0"><Hash className="w-5 h-5" /></span>}
          title={r.name}
          subtitle={r.description || `${r.people} ${r.people === 1 ? "person" : "people"}`}
          end={r.online > 0 && <span className="text-xs text-brand shrink-0">{r.online} online</span>}
          onClick={() => onPick(r.name)}
        />
      ))}
    </section>
  );
}
