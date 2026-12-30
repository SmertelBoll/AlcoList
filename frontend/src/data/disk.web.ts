import type { Change, OutboxRow, StoredRecord } from "./diskTypes";

// The site's storage: the same as disk.ts, in the browser's IndexedDB. (expo-sqlite in a browser needs special page
// headers that Safari only partly supports, and lets only one tab open the database.)
//   entities: [collection, id] -> { collection, id, data }
//   outbox:   seq -> { seq, collection, id, op, data }, with an index by record
//   meta:     key -> value
//   photos:   id -> { id, file, sent }
const NAME = "alcolist";
const VERSION = 1;

type Row = Omit<OutboxRow, "seq">;
type Photo = { id: string; file: Blob; sent: boolean };

let opening: Promise<IDBDatabase> | null = null;

const open = () => {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("entities", { keyPath: ["collection", "id"] });
      db.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true }).createIndex("record", ["collection", "id"]);
      db.createObjectStore("meta");
      db.createObjectStore("photos", { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      // The browser may close it (storage cleared, a newer version in another tab): the next call opens it again.
      const forget = () => {
        opening = null;
      };
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
};

const result = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

type Store = "entities" | "outbox" | "meta" | "photos";

const read = async <T,>(name: Store, get: (store: IDBObjectStore) => IDBRequest<T>) =>
  result(get((await open()).transaction(name, "readonly").objectStore(name)));

// Runs the work in one transaction and waits until it is on disk. Only requests of this transaction may be awaited in it.
const write = async <T,>(names: Store[], work: (store: (name: Store) => IDBObjectStore) => T | Promise<T>): Promise<T> => {
  const transaction = (await open()).transaction(names, "readwrite");
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  // Handled below; without this an abort during the work would also be reported as unhandled.
  done.catch(() => {});
  let value: T;
  try {
    value = await work((name) => transaction.objectStore(name));
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // Already over.
    }
    throw error;
  }
  await done;
  return value;
};

// Tells the site's other tabs that the records changed.
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("alcolist.data");
const tellOthers = () => channel?.postMessage("changed");

export const onOutsideChange = (listener: () => void) => {
  channel?.addEventListener("message", listener);
  return () => channel?.removeEventListener("message", listener);
};

export const readRecords = () => read<StoredRecord[]>("entities", (store) => store.getAll());

export const writeLocal = async (changes: Change[]) => {
  await write(["entities", "outbox"], async (store) => {
    for (const { collection, id, data } of changes) {
      const queued = (await result(store("outbox").index("record").getAll([collection, id]))) as OutboxRow[];
      for (const row of queued) if (data === null || row.op === "upsert") store("outbox").delete(row.seq);
      if (data === null) store("entities").delete([collection, id]);
      else store("entities").put({ collection, id, data } satisfies StoredRecord);
      await result(store("outbox").add({ collection, id, op: data === null ? "delete" : "upsert", data } satisfies Row));
    }
  });
  tellOthers();
};

export const writeRemote = async (changes: Change[], { skipUnsent }: { skipUnsent: boolean }) => {
  const written = await write(["entities", "outbox"], async (store) => {
    const queued = skipUnsent ? ((await result(store("outbox").getAll())) as OutboxRow[]) : [];
    const unsent = new Set(queued.map((row) => `${row.collection}/${row.id}`));
    const kept = changes.filter(({ collection, id }) => !unsent.has(`${collection}/${id}`));
    for (const { collection, id, data } of kept) {
      if (data === null) store("entities").delete([collection, id]);
      else store("entities").put({ collection, id, data } satisfies StoredRecord);
    }
    return kept;
  });
  if (written.length) tellOthers();
  return written;
};

export const readOutbox = (limit: number) => read<OutboxRow[]>("outbox", (store) => store.getAll(null, limit));

export const countOutbox = () => read<number>("outbox", (store) => store.count());

export const dropOutbox = (seqs: number[]) => write(["outbox"], (store) => seqs.forEach((seq) => store("outbox").delete(seq)));

export const getMeta = async (key: string) => (await read<string | undefined>("meta", (store) => store.get(key))) ?? null;

export const setMeta = (values: Record<string, string>) =>
  write(["meta"], (store) => Object.entries(values).forEach(([key, value]) => store("meta").put(value, key)));

export const wipe = async (keepMeta: boolean) => {
  const names: Store[] = keepMeta ? ["entities", "outbox", "photos"] : ["entities", "outbox", "photos", "meta"];
  await write(names, (store) => names.forEach((name) => store(name).clear()));
  tellOthers();
};

// --- pictures -----------------------------------------------------------------------------------------------------

export const keepPhoto = async (id: string, uri: string) => {
  const file = await (await fetch(uri)).blob();
  await write(["photos"], (store) => store("photos").put({ id, file, sent: false } satisfies Photo));
};

// One address per picture while the page is open.
const uris = new Map<string, string>();

export const photoUri = async (id: string) => {
  const known = uris.get(id);
  if (known) return known;
  const photo = await read<Photo | undefined>("photos", (store) => store.get(id));
  if (!photo) return null;
  const uri = URL.createObjectURL(photo.file);
  uris.set(id, uri);
  return uri;
};

// A picture made on another device is kept too, so it is there without internet. null: couldn't be.
export const keepRemotePhoto = async (id: string, url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const file = await response.blob();
    await write(["photos"], (store) => store("photos").put({ id, file, sent: true } satisfies Photo));
    return photoUri(id);
  } catch {
    return null;
  }
};

export const unsentPhotos = async (): Promise<{ id: string; file: Blob }[]> =>
  (await read<Photo[]>("photos", (store) => store.getAll())).filter((photo) => !photo.sent);

export const markPhotoSent = (id: string) =>
  write(["photos"], async (store) => {
    const photo = (await result(store("photos").get(id))) as Photo | undefined;
    if (photo) store("photos").put({ ...photo, sent: true });
  });

export const deletePhotoFiles = () => {
  uris.forEach((uri) => URL.revokeObjectURL(uri));
  uris.clear();
};
