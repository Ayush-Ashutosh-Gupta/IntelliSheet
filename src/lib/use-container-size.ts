import { useEffect, useRef, useState } from 'react';

/**
 * Observe the real pixel size of a container element.
 *
 * On phones the visible height changes when the browser bars show or hide,
 * when the device rotates, or when the on-screen keyboard opens. Listening
 * to the container itself (instead of only the window) keeps a canvas sized
 * to what the user actually sees, with no fixed-height guessing.
 */
export function useContainerSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      });
    });
    ro.observe(el);
    const w0 = el.clientWidth;
    const h0 = el.clientHeight;
    if (w0 > 0 && h0 > 0) setSize({ width: w0, height: h0 });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return { ref, size };
}

/** True when the viewport is below the desktop breakpoint (1024px). */
export function useIsCompact(): boolean {
  const [compact, setCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = () => setCompact(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return compact;
}
