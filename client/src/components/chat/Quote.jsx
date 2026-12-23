import { nameOf, useMe, useStore } from "@/state/store";
import { useFileUrl } from "@/lib/files";
import { preview } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Quote({ quote, onClick, className }) {
  const me = useMe();
  useStore((s) => s.users[quote.sender]?.displayName); // re-render when the name changes
  const thumb = useFileUrl(quote.type === "image" ? quote.file : null);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick && { type: "button", onClick })}
      className={cn("w-full flex text-left rounded-xl overflow-hidden bg-black/10 dark:bg-black/20", className)}
    >
      <span className="flex-1 min-w-0 px-2.5 py-1.5">
        <span className="block text-[13px] font-medium text-brand truncate">
          {nameOf(quote.sender)}
          {quote.statusId && " · Status"}
        </span>
        <span className="block text-[13px] opacity-75 line-clamp-2 wrap-anywhere">
          {preview(quote, { nameOf, meId: me?._id })}
        </span>
      </span>
      {thumb && <img src={thumb} alt="" className="w-14 object-cover shrink-0" />}
    </Tag>
  );
}
