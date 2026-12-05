import { useCallback, useEffect, useRef, useState } from 'react';

/** Real Fullscreen API with a CSS fallback for browsers/iframes that block it. */
export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [native, setNative] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const on = () => setNative(document.fullscreenElement === ref.current && !!ref.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  useEffect(() => {
    if (!fallback) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFallback(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fallback]);

  const toggle = useCallback(async () => {
    if (native) return void document.exitFullscreen();
    if (fallback) return setFallback(false);
    try {
      if (!ref.current?.requestFullscreen) throw new Error('unsupported');
      await ref.current.requestFullscreen();
    } catch {
      setFallback(true);
    }
  }, [native, fallback]);

  return { ref, isFullscreen: native || fallback, fallback, toggle };
}
