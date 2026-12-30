import type { ReactNode } from "react";

// The fields of a sign-in or a password. The phone app needs nothing around them; a browser does (Form.web.tsx).
export function Form({ children }: { children: ReactNode; gap: number; username?: string }) {
  return children;
}
