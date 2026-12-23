import { useRef } from "react";
import { Search, X } from "lucide-react";

export default function SearchField({ value, onChange, placeholder = "Search", ...props }) {
  const input = useRef(null);
  return (
    <div className="relative flex items-center">
      <Search className="w-4 h-4 text-dim absolute left-3 pointer-events-none" />
      <input
        ref={input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) onChange("");
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full h-9 pl-9 pr-9 rounded-full bg-bar text-ink placeholder:text-dim text-sm outline-none"
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            input.current.focus();
          }}
          className="absolute right-3 text-dim hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
