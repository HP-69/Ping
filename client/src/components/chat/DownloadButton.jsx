import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadFile } from "@/lib/files";

// Encrypted files are decrypted before they can be saved, so this cannot be a plain link
export default function DownloadButton({ file, className }) {
  const [busy, setBusy] = useState(false);
  const Icon = busy ? Loader2 : Download;
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={`Download ${file.name || "file"}`}
      title="Download"
      onClick={async () => {
        setBusy(true);
        await downloadFile(file);
        setBusy(false);
      }}
      className={className}
    >
      <Icon className={`w-5 h-5 ${busy ? "animate-spin" : ""}`} />
    </button>
  );
}
