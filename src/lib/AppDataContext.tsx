"use client";

import { createContext, useContext, useState } from "react";
import type { Profile } from "@/lib/types/database";

interface AppData {
  profile: Profile;
  roster: Profile[];
  setRoster: (roster: Profile[]) => void;
}

const AppDataContext = createContext<AppData | null>(null);

export function AppDataProvider({
  profile,
  roster: initialRoster,
  children,
}: {
  profile: Profile;
  roster: Profile[];
  children: React.ReactNode;
}) {
  const [roster, setRoster] = useState(initialRoster);
  return (
    <AppDataContext.Provider value={{ profile, roster, setRoster }}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used within AppDataProvider");
  return ctx;
}

export function useRosterMember(id: string) {
  const { roster } = useAppData();
  return roster.find((p) => p.id === id);
}
