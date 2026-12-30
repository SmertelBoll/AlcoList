import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { ApiError, api } from "@/api/client";
import { newId } from "@/utils/id";
import * as disk from "./disk";

// Pictures of own drinks: cut to a square and shrunk on the device, kept locally and uploaded to the server's private
// storage during sync. A drink only stores the picture's id.

const SIDE = 320;
const QUALITY = 0.85;
const URL_MARGIN_MS = 5 * 60 * 1000;

// Shrinks a picked image and keeps it under a new photo id. Returns the id.
export const addPhoto = async (source: { uri: string; width: number; height: number }) => {
  const id = newId();
  const side = Math.min(source.width, source.height);
  const context = ImageManipulator.manipulate(source.uri);
  context.crop({ originX: Math.floor((source.width - side) / 2), originY: Math.floor((source.height - side) / 2), width: side, height: side });
  context.resize({ width: SIDE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });

  await disk.keepPhoto(id, saved.uri);
  return id;
};

const signedUrls = new Map<string, { url: string; expiresAt: number }>();

// Where to show a photo from: the local file when this device has it, otherwise a short-lived signed URL.
export const photoSource = async (id: string) => {
  const local = await disk.photoUri(id);
  if (local) return local;
  const cached = signedUrls.get(id);
  if (cached && cached.expiresAt - URL_MARGIN_MS > Date.now()) return cached.url;
  const { url, expiresAt } = await api.get<{ url: string; expiresAt: string }>(`/photos/${id}`);
  signedUrls.set(id, { url, expiresAt: Date.parse(expiresAt) });
  return (await disk.keepRemotePhoto(id, url)) ?? url;
};

const formFile = (id: string, file: Blob) => {
  const form = new FormData();
  form.append("id", id);
  form.append("photo", file, `${id}.jpg`);
  return form;
};

// Called by sync before the outbox goes up. Re-sending an id is harmless (the server returns the existing photo).
// Never throws: a photo that fails stays pending for the next sync, and the records still go up (other devices show a
// placeholder until the picture arrives). Returns the last error code, or null when everything went up.
const PHOTO_TIMEOUT_MS = 60_000;

export const uploadPendingPhotos = async (): Promise<string | null> => {
  let lastError: string | null = null;
  for (const { id, file } of await disk.unsentPhotos()) {
    try {
      // A photo over mobile data can take longer than an ordinary request; re-sending is harmless.
      await api.post("/photos", formFile(id, file), { timeoutMs: PHOTO_TIMEOUT_MS, retry: true });
      await disk.markPhotoSent(id);
    } catch (error) {
      lastError = error instanceof ApiError ? error.code : "photos.failed";
      console.warn(`photo ${id} not uploaded:`, error instanceof ApiError ? `${error.status} ${error.code}` : error);
      // No storage on the server or no connection: the rest would fail the same way.
      if (error instanceof ApiError && (error.code === "photo.storageNotConfigured" || error.status === 0)) break;
    }
  }
  return lastError;
};
