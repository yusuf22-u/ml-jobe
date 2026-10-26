import { useEffect, useState } from 'react';

export function useFlash(ms = 5000) {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), ms);
    return () => clearTimeout(id);
  }, [msg, ms]);
  return [msg, setMsg];
}