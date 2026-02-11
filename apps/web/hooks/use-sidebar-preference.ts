"use client";

import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";

const STORAGE_KEY = "appmeee-sidebar-collapsed";

export function useSidebarPreference() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);

  // Read from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      setSidebarCollapsed(saved === "true");
    }
  }, [setSidebarCollapsed]);

  // Write to localStorage on change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(collapsed));
  }, [collapsed]);
}
