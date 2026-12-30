import { Directory, File, Paths } from "expo-file-system";
import { getDb, serialWrite } from "./db";
import type { Change, OutboxRow, StoredRecord } from "./diskTypes";

// Where the device keeps its data. On the phone it is SQLite (this file); the site keeps the same things in the
// browser's IndexedDB (disk.web.ts). Everything else in data/ only calls these functions.

export const readRecords = async () =>
  (await getDb()).getAllAsync<StoredRecord>("SELECT collection, id, data FROM entities");

// Local changes and their place in the queue for the server, in one transaction. An earlier unsent edit of the same
// record is replaced, so only the latest version is sent; a deletion replaces everything queued for the record.
export const writeLocal = (changes: Change[]) =>
  serialWrite((db) =>
    db.withTransactionAsync(async () => {
      for (const { collection, id, data } of changes) {
        if (data === null) {
          await db.runAsync("DELETE FROM entities WHERE collection = ? AND id = ?", collection, id);
          await db.runAsync("DELETE FROM outbox WHERE collection = ? AND id = ?", collection, id);
          await db.runAsync("INSERT INTO outbox (collection, id, op) VALUES (?, ?, 'delete')", collection, id);
        } else {
          await db.runAsync("INSERT OR REPLACE INTO entities (collection, id, data) VALUES (?, ?, ?)", collection, id, data);
          await db.runAsync("DELETE FROM outbox WHERE collection = ? AND id = ? AND op = 'upsert'", collection, id);
          await db.runAsync("INSERT INTO outbox (collection, id, op, data) VALUES (?, ?, 'upsert', ?)", collection, id, data);
        }
      }
    })
  );

// Records from the server. With skipUnsent, one that has an unsent local edit is left alone. Returns those written.
export const writeRemote = async (changes: Change[], { skipUnsent }: { skipUnsent: boolean }) => {
  const written: Change[] = [];
  await serialWrite(async (db) => {
    const unsent = new Set(
      skipUnsent
        ? (await db.getAllAsync<{ collection: string; id: string }>("SELECT collection, id FROM outbox")).map((row) => `${row.collection}/${row.id}`)
        : []
    );
    await db.withTransactionAsync(async () => {
      for (const change of changes) {
        const { collection, id, data } = change;
        if (unsent.has(`${collection}/${id}`)) continue;
        if (data === null) await db.runAsync("DELETE FROM entities WHERE collection = ? AND id = ?", collection, id);
        else await db.runAsync("INSERT OR REPLACE INTO entities (collection, id, data) VALUES (?, ?, ?)", collection, id, data);
        written.push(change);
      }
    });
  });
  return written;
};

export const readOutbox = async (limit: number) =>
  (await getDb()).getAllAsync<OutboxRow>("SELECT seq, collection, id, op, data FROM outbox ORDER BY seq LIMIT ?", limit);

export const countOutbox = async () =>
  (await (await getDb()).getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM outbox"))?.n ?? 0;

export const dropOutbox = (seqs: number[]) =>
  serialWrite(async (db) => {
    if (!seqs.length) return;
    await db.runAsync(`DELETE FROM outbox WHERE seq IN (${seqs.map(() => "?").join(",")})`, ...seqs);
  });

export const getMeta = async (key: string) =>
  (await (await getDb()).getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = ?", key))?.value ?? null;

export const setMeta = (values: Record<string, string>) =>
  serialWrite((db) =>
    db.withTransactionAsync(async () => {
      for (const [key, value] of Object.entries(values)) {
        await db.runAsync("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", key, value);
      }
    })
  );

export const wipe = (keepMeta: boolean) =>
  serialWrite((db) =>
    db.withTransactionAsync(async () => {
      await db.runAsync("DELETE FROM entities");
      await db.runAsync("DELETE FROM outbox");
      await db.runAsync("DELETE FROM photos");
      if (!keepMeta) await db.runAsync("DELETE FROM meta");
    })
  );

// Another tab of the site changed the data; the phone has only one app.
export const onOutsideChange = (_listener: () => void) => () => {};

// --- pictures -----------------------------------------------------------------------------------------------------

const photosDir = () => new Directory(Paths.document, "photos");

// The picture sits in a cache folder the system may clear: it moves next to the app's data.
export const keepPhoto = async (id: string, uri: string) => {
  const dir = photosDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const target = new File(dir, `${id}.jpg`);
  new File(uri).moveSync(target);
  await serialWrite((db) => db.runAsync("INSERT OR REPLACE INTO photos (id, uri, uploaded) VALUES (?, ?, 0)", id, target.uri));
};

// The phone's image component keeps downloaded pictures itself.
export const keepRemotePhoto = async (_id: string, _url: string): Promise<string | null> => null;

export const photoUri = async (id: string) =>
  (await (await getDb()).getFirstAsync<{ uri: string }>("SELECT uri FROM photos WHERE id = ?", id))?.uri ?? null;

// Expo's fetch rejects React Native's { uri, name, type } descriptor; a file-system File implements Blob and is read
// straight from disk. The file is saved as <id>.jpg, so its name and type are right.
export const unsentPhotos = async (): Promise<{ id: string; file: Blob }[]> =>
  (await (await getDb()).getAllAsync<{ id: string; uri: string }>("SELECT id, uri FROM photos WHERE uploaded = 0")).map(({ id, uri }) => ({
    id,
    file: new File(uri),
  }));

export const markPhotoSent = (id: string) => serialWrite((db) => db.runAsync("UPDATE photos SET uploaded = 1 WHERE id = ?", id));

export const deletePhotoFiles = () => {
  try {
    const dir = photosDir();
    if (dir.exists) dir.delete();
  } catch (error) {
    console.warn("photo files not deleted:", error);
  }
};

