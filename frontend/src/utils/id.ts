import * as Crypto from "expo-crypto";

// Records get their id on the device, so they can be made offline.
export const newId = () => Crypto.randomUUID();
