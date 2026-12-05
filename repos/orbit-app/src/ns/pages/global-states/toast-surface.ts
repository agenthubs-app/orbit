import { createContext, useContext, useEffect } from "react";

export const NsToastSurfaceContext = createContext<((bottom: number) => () => void) | null>(null);

export function useNsToastSurface(active: boolean, bottom: number) {
  const register = useContext(NsToastSurfaceContext);
  useEffect(() => active ? register?.(bottom) : undefined, [active, bottom, register]);
}
