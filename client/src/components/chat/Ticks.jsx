import { AlertCircle, Circle, CircleCheck, Clock3 } from "lucide-react";
import { useMe } from "@/state/store";
import { cn } from "@/lib/utils";

const VIEW = {
  pending: [Clock3, "Waiting to send"],
  failed: [AlertCircle, "Not sent"],
  sent: [Circle, "Sent"],
  delivered: [CircleCheck, "Delivered"],
  read: [CircleCheck, "Read"],
};

export default function Ticks({ status, group = false, className }) {
  const me = useMe();
  // Turning off your own read receipts hides everyone else's from you too
  const hidden = !group && me?.privacy?.readReceipts === false;
  const shown = status === "read" && hidden ? "delivered" : status;
  const [Icon, label] = VIEW[shown] || VIEW.sent;
  return (
    <Icon
      role="img"
      aria-label={label}
      className={cn("w-3.5 h-3.5 shrink-0", className, shown === "read" && "text-read", shown === "failed" && "text-danger")}
    />
  );
}
