"use client";

import type { ReactNode } from "react";
import { GUEST_NAME } from "@/lib/me";
import { canUseGodMode, useMe } from "../store";

/** God mode is for the founder and admins. On the server this check must be enforced too. */
export function GodModeGate({ children }: { children: ReactNode }) {
  const me = useMe();
  if (GUEST_NAME) {
    return (
      <div className="border border-line bg-panel px-6 py-16 text-center text-sm text-muted">
        This page isn&apos;t available.
      </div>
    );
  }
  if (!canUseGodMode(me)) {
    return (
      <div className="border border-line bg-panel px-6 py-16 text-center">
        <div className="text-lg font-light uppercase tracking-wide">
          Admins only
        </div>
        <p className="mt-2 text-sm text-muted">
          God mode is for the founder and the admins they appoint.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
