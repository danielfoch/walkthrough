"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const Context = createContext({
  reason: null as string | null,
  setBlock: (_key: string, _reason: string | null) => {},
});

export function ReportEditingState({ children }: { children: React.ReactNode }) {
  const [blocks, setBlocks] = useState<Record<string, string>>({});
  const setBlock = useCallback((key: string, reason: string | null) => {
    setBlocks((current) => {
      if (current[key] === reason || (!reason && !(key in current))) return current;
      const next = { ...current };
      if (reason) next[key] = reason;
      else delete next[key];
      return next;
    });
  }, []);
  const value = useMemo(() => ({ reason: Object.values(blocks)[0] ?? null, setBlock }), [blocks, setBlock]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useReportEditing = () => useContext(Context);

export function useEditingBlock(key: string, reason: string | null) {
  const { setBlock } = useReportEditing();
  useEffect(() => {
    setBlock(key, reason);
    return () => setBlock(key, null);
  }, [key, reason, setBlock]);
}
