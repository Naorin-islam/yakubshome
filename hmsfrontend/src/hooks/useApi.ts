"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";

interface State<T> {
  data: T | null;
  loading: boolean;
  error: string;
}

/**
 * Loads data on mount (and whenever `deps` change) and exposes `reload`.
 * State is only set after the request settles, never synchronously in the effect.
 */
export function useApi<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: "" });
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const settle = useCallback(async (isCancelled: () => boolean) => {
    try {
      const data = await loaderRef.current();
      if (!isCancelled()) setState({ data, loading: false, error: "" });
    } catch (err) {
      if (!isCancelled()) {
        setState((prev) => ({ ...prev, loading: false, error: errorMessage(err, "Failed to load data") }));
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void settle(() => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settle, ...deps]);

  const reload = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    await settle(() => false);
  }, [settle]);

  const setData = useCallback(
    (data: T | null) => setState((prev) => ({ ...prev, data })),
    []
  );

  return { ...state, setData, reload };
}
