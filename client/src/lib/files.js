import { useEffect, useState } from "react";
import { toast } from "@/state/store";
import { downloadUrl, mediaUrl } from "./api";
import { unsealFile } from "./crypto";

const SHOWN_AS_IS = /^(image|video|audio)\/[\w.+-]+/;
const opened = new Map(); // server path -> Promise of an object URL

export const fetchFile = async (file) => {
  const res = await fetch(mediaUrl(file.url));
  if (!res.ok) throw new Error("This file is no longer available");
  if (!file.key) return res.blob();
  const bytes = await unsealFile(await res.arrayBuffer(), file);
  // The sender chose this type, so nothing that could run as a page gets through
  return new Blob([bytes], { type: SHOWN_AS_IS.test(file.mime) ? file.mime : "application/octet-stream" });
};

const open = (file) => {
  const id = file.url.split("?")[0];
  if (!opened.has(id)) {
    const url = fetchFile(file).then(URL.createObjectURL);
    url.catch(() => opened.delete(id)); // may work next time
    opened.set(id, url);
  }
  return opened.get(id);
};

export const forgetFiles = () => {
  opened.forEach((url) => url.then(URL.revokeObjectURL, () => {}));
  opened.clear();
};

// A URL to show the file with. Encrypted files are fetched and decrypted first;
// until then, or while `wanted` is false, there is none.
export const useFileUrl = (file, wanted = true) => {
  const [found, setFound] = useState({});
  const sealed = file?.key && file.url;
  useEffect(() => {
    if (!sealed || !wanted) return;
    let cancelled = false;
    open(file).then(
      (url) => !cancelled && setFound({ for: sealed, url }),
      () => {}
    );
    return () => {
      cancelled = true;
    };
    // The path identifies the file; the object around it changes with every receipt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sealed, wanted]);
  if (!file) return undefined;
  if (sealed) return found.for === sealed ? found.url : undefined;
  return mediaUrl(file.url) || undefined;
};

export const downloadFile = async (file) => {
  const link = document.createElement("a");
  link.download = file.name || "file";
  try {
    link.href = file.key ? await open(file) : downloadUrl(file);
    link.click();
  } catch (err) {
    toast(err.message || "This file can't be opened", "error");
  }
};
