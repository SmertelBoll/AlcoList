import type { ReactNode } from "react";

// A real <form>: only inside one does the phone's or browser's password manager offer a strong password for a new
// account, and saved ones for an old account. Sending is up to the fields and buttons themselves.
// username: whose password it is, when no field on the screen says so.
export function Form({ children, gap, username }: { children: ReactNode; gap: number; username?: string }) {
  return (
    <form method="post" onSubmit={(event) => event.preventDefault()} style={{ display: "flex", flexDirection: "column", gap, margin: 0 }}>
      {username ? <input type="text" name="username" autoComplete="username" value={username} readOnly hidden /> : null}
      {children}
    </form>
  );
}
