import { useState } from "react";
import { Users } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

const initials = (name) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : words;
  return letters.map((w) => [...w][0]).join("").toUpperCase() || "?";
};
// The same name always gets the same colour, dark enough for white letters
const colourOf = (name) => {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.codePointAt(0)) % 360;
  return `hsl(${hash} 45% 38%)`;
};

export default function Avatar({ src, name = "", size = 48, online = false, group = false, className }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const url = mediaUrl(src);
  const usable = url && failedSrc !== url;
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      {usable ? (
        <img
          src={url}
          alt={name}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(url)}
          className="w-full h-full rounded-[32%] object-cover bg-field"
        />
      ) : group ? (
        <span className="w-full h-full rounded-[32%] bg-field text-dim grid place-items-center">
          <Users style={{ width: size * 0.5, height: size * 0.5 }} />
        </span>
      ) : (
        <span aria-hidden="true" className="w-full h-full rounded-[32%] text-white font-semibold grid place-items-center select-none leading-none" style={{ background: colourOf(name), fontSize: size * 0.4 }}>
          {initials(name)}
        </span>
      )}
      {online && (
        <span
          title="Online"
          className="absolute -bottom-0.5 -right-0.5 rounded-full bg-brand border-2 border-panel"
          style={{ width: Math.max(10, size * 0.27), height: Math.max(10, size * 0.27) }}
        />
      )}
    </span>
  );
}
