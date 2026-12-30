export const onConnection = (listener: () => void) => {
  window.addEventListener("online", listener);
  return () => window.removeEventListener("online", listener);
};
