export const canUseFiles = true;

const MAX_BYTES = 50 * 1024 * 1024;

// Into the device's downloads.
export const saveFile = (name: string, content: string | Uint8Array, type: string) => {
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once: iPhone reads the file after the tap.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

// The text of a file the user chooses; null when they change their mind, "" for one that can't be ours.
export const pickFile = (accept = ".json,application/json") =>
  new Promise<string | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";
    // In the page while it's open: iPhone may drop one that isn't.
    document.body.append(input);
    const done = (text: string | null) => {
      input.remove();
      resolve(text);
    };
    input.addEventListener("cancel", () => done(null));
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return done(null);
      if (file.size > MAX_BYTES) return done("");
      file.text().then(done, () => done(""));
    });
    input.click();
  });
