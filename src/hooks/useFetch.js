import { useEffect, useState } from 'react';
import { api } from '../api/client';

export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: '', loading: Boolean(path) });

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    api(path, { signal: ctrl.signal })
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((e) => { if (e.name !== 'AbortError') setState({ data: null, error: e.message, loading: false }); });
    return () => ctrl.abort();
  }, [path]);

  return state;
}