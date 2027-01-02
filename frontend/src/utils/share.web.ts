// Copies: on a computer there is often nothing to share with, and a handle is mostly pasted into a chat.
export const shareText = async (text: string) => {
  await navigator.clipboard.writeText(text);
  return true;
};
