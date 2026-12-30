import { Capacitor, registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { openDB } from "idb";

export type Entry = {
  id: string;
  name: string;
  size: number;
  opened: number;
  page: number;
  count?: number;
};
const native = Capacitor.isNativePlatform();
const directory =
  Capacitor.getPlatform() === "android"
    ? Directory.Data
    : Directory.LibraryNoCloud;
function identifier() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
const db = openDB("folio", 1, {
  upgrade(database) {
    database.createObjectStore("index", { keyPath: "id" });
    database.createObjectStore("files");
  },
});
const filePath = (id: string) => ({
  directory,
  path: "library/" + id + ".pdf",
});
export async function list(): Promise<Entry[]> {
  return (await (await db).getAll("index")).sort((a, b) => b.opened - a.opened);
}
export async function remember(
  id: string,
  changes: Partial<Pick<Entry, "page" | "opened" | "name" | "count">>,
) {
  const tx = (await db).transaction("index", "readwrite");
  const record = await tx.store.get(id);
  if (record) await tx.store.put({ ...record, ...changes });
  await tx.done;
}
function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function store(file: File, signal: AbortSignal) {
  const database = await db;
  signal.throwIfAborted();
  const id = identifier();
  const entry = {
    id,
    name: file.name,
    size: file.size,
    opened: Date.now(),
    page: 1,
  };
  if (native) {
    const target = filePath(id);
    try {
      const block = 768 * 1024;
      for (let i = 0; i < file.size; i += block) {
        signal.throwIfAborted();
        const data = await encode(file.slice(i, i + block));
        if (i === 0)
          await Filesystem.writeFile({ ...target, data, recursive: true });
        else await Filesystem.appendFile({ ...target, data });
      }
      if ((await Filesystem.stat(target)).size !== file.size)
        throw Error("Incomplete copy");
      await database.put("index", entry);
    } catch (e) {
      await Filesystem.deleteFile(target).catch(() => {});
      throw e;
    }
  } else {
    async function persist(value: File | ArrayBuffer[]) {
      const tx = database.transaction(["index", "files"], "readwrite");
      await Promise.all([
        tx.objectStore("files").put(value, id),
        tx.objectStore("index").put(entry),
        tx.done,
      ]);
    }
    try {
      await persist(file);
    } catch (error) {
      // Some WebKit data stores reject Blob/File records but allow binary buffers.
      if (
        !(error instanceof DOMException) ||
        !["UnknownError", "DataCloneError"].includes(error.name)
      )
        throw error;
      const parts: ArrayBuffer[] = [];
      const block = 1024 * 1024;
      for (let offset = 0; offset < file.size; offset += block) {
        signal.throwIfAborted();
        parts.push(await file.slice(offset, offset + block).arrayBuffer());
      }
      await persist(parts);
    }
  }
  return entry;
}
export async function read(entry: Entry) {
  let blob: Blob;
  if (native) {
    const { uri } = await Filesystem.getUri(filePath(entry.id));
    const response = await fetch(Capacitor.convertFileSrc(uri));
    if (!response.ok) throw Error("Read failed");
    blob = await response.blob();
  } else {
    const value = await (await db).get("files", entry.id);
    blob = Array.isArray(value) ? new Blob(value) : value;
  }
  if (blob?.size !== entry.size) throw Error("Missing file");
  return new File([blob], entry.name, { type: "application/pdf" });
}
export async function remove(id: string) {
  localStorage.removeItem("reading:" + id);
  const database = await db;
  if (native) await Filesystem.deleteFile(filePath(id));
  const tx = database.transaction(["index", "files"], "readwrite");
  await Promise.all([
    tx.objectStore("files").delete(id),
    tx.objectStore("index").delete(id),
    tx.done,
  ]);
}
const exporter = registerPlugin<{
  save(options: { uri: string; name: string }): Promise<void>;
}>("PdfExport");
export const canShare = (file: File) =>
  native || !!navigator.canShare?.({ files: [file] });
export async function send(file: File, id: string, share: boolean) {
  if (native) {
    const name =
      file.name
        .replace(/[^\p{L}\p{N} ._()-]/gu, "_")
        .slice(0, 75)
        .replace(/\.pdf$/i, "") + ".pdf";
    const source = filePath(id);
    if (!share && Capacitor.getPlatform() === "android") {
      const { uri } = await Filesystem.getUri(source);
      return exporter.save({ uri, name });
    }
    const path = "outgoing/" + identifier();
    await Filesystem.mkdir({
      directory: Directory.Cache,
      path,
      recursive: true,
    });
    const to = path + "/" + name;
    await Filesystem.copy({
      ...source,
      from: source.path,
      to,
      toDirectory: Directory.Cache,
    });
    const { uri } = await Filesystem.getUri({
      path: to,
      directory: Directory.Cache,
    });
    if (!share) return exporter.save({ uri, name });
    await Share.share({ files: [uri], title: name });
  } else if (share) {
    await navigator.share({ files: [file] });
  } else {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}
export async function cleanShares() {
  if (!native) return;
  const options = { directory: Directory.Cache, path: "outgoing" };
  const { files } = await Filesystem.readdir(options).catch(() => ({
    files: [],
  }));
  for (const f of files)
    if (Date.now() - f.mtime > 86400000)
      await Filesystem.rmdir({
        ...options,
        path: "outgoing/" + f.name,
        recursive: true,
      });
}

export async function download(file: File) {
  if (!native) return send(file, "", false);
  const dir = "outgoing/" + identifier();
  const name = file.name.replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(-90);
  const target = { directory: Directory.Cache, path: dir + "/" + name };
  const block = 768 * 1024;
  for (let i = 0; i < file.size; i += block) {
    const data = await encode(file.slice(i, i + block));
    if (i === 0)
      await Filesystem.writeFile({ ...target, data, recursive: true });
    else await Filesystem.appendFile({ ...target, data });
  }
  const { uri } = await Filesystem.getUri(target);
  await exporter.save({ uri, name });
}

// Only remove the app's own storage. Never follow external export destinations.
export async function clearData() {
  const database = await db;
  if (native) {
    for (const dir of [
      { directory: Directory.Cache, path: "outgoing" },
      { directory, path: "library" },
    ]) {
      const root = await Filesystem.readdir({
        directory: dir.directory,
        path: "",
      });
      if (
        root.files.some(
          (item) => item.name === dir.path && item.type === "directory",
        )
      ) {
        await Filesystem.rmdir({ ...dir, recursive: true });
      }
    }
  }
  const tx = database.transaction(["index", "files"], "readwrite");
  await Promise.all([
    tx.objectStore("files").clear(),
    tx.objectStore("index").clear(),
    tx.done,
  ]);
  for (const k of Object.keys(localStorage))
    if (k.startsWith("reading:") || ["activity", "hiddenSamples"].includes(k))
      localStorage.removeItem(k);
}
