"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { QueueProject } from "@/lib/dashboard";

const QueueContext = createContext<QueueProject[]>([]);

/** Sends the validation queue to the browser once, for every dashboard panel. */
export function QueueProvider({ queue, children }: { queue: QueueProject[]; children: ReactNode }) {
  return <QueueContext.Provider value={queue}>{children}</QueueContext.Provider>;
}

export const useQueue = () => useContext(QueueContext);
