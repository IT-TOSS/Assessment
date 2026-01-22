"use client";

import { ToastProvider as Provider } from "./Toast";

export function ToastProviderWrapper({ children }) {
  return <Provider>{children}</Provider>;
}
