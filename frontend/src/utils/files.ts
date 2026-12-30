// Saving and opening a file is made for the site only (files.web.ts); the phone app doesn't offer it.
export const canUseFiles = false;
export const saveFile = (_name: string, _content: string | Uint8Array, _type: string) => {};
export const pickFile = async (_accept?: string): Promise<string | null> => null;
