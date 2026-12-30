import * as disk from "./disk";
import type { Change } from "./diskTypes";
import { COLLECTIONS, type Collection, type EntityMap } from "./types";

// In-memory mirror of the stored records. Screens read from it synchronously (useCollection), so lists and
// statistics never wait for the database; every write also goes to the device's storage (disk.ts).

type AnyEntity = EntityMap[Collection];
type Listener = () => void;

const records = new Map<Collection, Map<string, AnyEntity>>(COLLECTIONS.map((name) => [name, new Map()]));
// Arrays handed to React: replaced (not mutated) on change, so useSyncExternalStore sees a new value.
const snapshots = new Map<Collection, AnyEntity[]>(COLLECTIONS.map((name) => [name, []]));
const listeners = new Set<Listener>();
let changeListener: (() => void) | null = null;
let edits = 0;

const refresh = (changed: Iterable<Collection>) => {
  for (const name of new Set(changed)) {
    snapshots.set(name, [...records.get(name)!.values()]);
  }
  listeners.forEach((listener) => listener());
};

export const subscribe = (listener: Listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getSnapshot = <C extends Collection>(collection: C) => snapshots.get(collection) as EntityMap[C][];

export const getRecord = <C extends Collection>(collection: C, id: string) =>
  records.get(collection)!.get(id) as EntityMap[C] | undefined;

// The sync engine registers here to be told about local writes.
export const onLocalChange = (listener: (() => void) | null) => {
  changeListener = listener;
};

export const loadAll = async () => {
  let rows: Awaited<ReturnType<typeof disk.readRecords>>;
  let before: number;
  // An edit made while reading isn't in what was read: it is read again.
  do {
    before = edits;
    rows = await disk.readRecords();
  } while (before !== edits);
  COLLECTIONS.forEach((name) => records.get(name)!.clear());
  for (const row of rows) {
    records.get(row.collection)?.set(row.id, { ...JSON.parse(row.data), id: row.id });
  }
  refresh(COLLECTIONS);
};

const toRow = <C extends Collection>(collection: C, entity: EntityMap[C]) => {
  const { id, ...data } = entity;
  return { collection, id, data: JSON.stringify(data) };
};

// Local create/edit: saved on the device at once, queued for the server.
// Screens see the change immediately (memory first); the write to disk follows, in order, and sync is only nudged once
// the record and its place in the queue are on disk.
export const saveEntity = <C extends Collection>(collection: C, entity: EntityMap[C]) => saveEntities(collection, [entity]);

// Several records of one collection in one transaction and one re-render. Memory first, as above.
export const saveEntities = async <C extends Collection>(collection: C, entities: EntityMap[C][]) => {
  if (!entities.length) return;
  const rows = entities.map((entity) => toRow(collection, entity));
  const map = records.get(collection)!;
  entities.forEach((entity) => map.set(entity.id, entity));
  edits += 1;
  refresh([collection]);
  await disk.writeLocal(rows);
  changeListener?.();
};

// For writes a screen doesn't wait for: the change is already visible, so a failed disk write is only logged.
export const reportWriteError = (error: unknown) => console.error("local write failed:", error);

export const removeEntity = (collection: Collection, id: string) => removeEntities(collection, [id]);

// Several deletions in one transaction and one re-render (e.g. an account's transactions). Memory first, as above.
export const removeEntities = async (collection: Collection, ids: string[]) => {
  if (!ids.length) return;
  const map = records.get(collection)!;
  ids.forEach((id) => map.delete(id));
  edits += 1;
  refresh([collection]);
  await disk.writeLocal(ids.map((id) => ({ collection, id, data: null })));
  changeListener?.();
};

export type RemoteChange = {
  collection: Collection;
  id: string;
  deleted: boolean;
  data?: Record<string, unknown>;
};

// Changes from /sync/pull. A record with an unsent local edit is skipped: the local version goes up on the next
// push and comes back from the server after that.
export const applyRemote = async (changes: RemoteChange[]) => {
  if (!changes.length) return;
  await write(
    changes
      .filter((change) => records.has(change.collection))
      .map(({ collection, id, deleted, data }) => ({ collection, id, data: deleted ? null : JSON.stringify(data ?? {}) })),
    { skipUnsent: true }
  );
};

const write = async (changes: Change[], options: { skipUnsent: boolean }) => {
  const written = await disk.writeRemote(changes, options);
  for (const { collection, id, data } of written) {
    const map = records.get(collection)!;
    if (data === null) map.delete(id);
    else map.set(id, { ...JSON.parse(data), id });
  }
  refresh(written.map((change) => change.collection));
};

// Replaces one record with the server's copy, or drops it when the server has none (after a rejected change).
export const replaceFromServer = (collection: Collection, id: string, data: Record<string, unknown> | null) =>
  write([{ collection, id, data: data && JSON.stringify(data) }], { skipUnsent: false });

export const { readOutbox, countOutbox, dropOutbox, getMeta, setMeta, onOutsideChange } = disk;

// Clears the records and the queue. `keepMeta` keeps whose data it was (used after "delete all data" elsewhere).
export const wipeLocal = async ({ keepMeta = false } = {}) => {
  await disk.wipe(keepMeta);
  disk.deletePhotoFiles();
  COLLECTIONS.forEach((name) => records.get(name)!.clear());
  refresh(COLLECTIONS);
};
