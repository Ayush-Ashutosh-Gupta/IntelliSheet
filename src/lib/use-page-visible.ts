import {useEffect, useRef} from 'react';

/**
 * Keeps a ref in sync with the tab visibility.
 * Render loops read the ref and skip their work while the tab is hidden.
 */
export function usePageVisible() {
  const visibleRef = useRef(typeof document === 'undefined' ? true : !document.hidden);

  useEffect(() => {
    const onVisibilityChange = () => {
      visibleRef.current = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return visibleRef;
}

type RendererLike = {
  setPixelRatio: (ratio: number) => void;
  setSize: (width: number, height: number, updateStyle?: boolean) => void;
  getPixelRatio?: () => number;
};

export type AdaptivePixelRatio = {
  feed: (now: number) => void;
  sync: () => void;
  reset: () => void;
};

/**
 * Lower the drawing-buffer scale when frames are slow, raise it when fast.
 * Starts at no more than 1.25 (or the display ratio if lower). The desktop
 * test browser renders a 944x800 physical-material scene very slowly, so a
 * fixed ratio left it at a handful of frames per second.
 * sync() only re-applies the current size; it never reads stale geometry.
 */
export function createAdaptivePixelRatio(
  renderer: RendererLike,
  getSize: () => { width: number; height: number },
): AdaptivePixelRatio {
  const deviceRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const start = Math.min(deviceRatio, 1.25);
  const levels = [start, 0.9, 0.75, 0.6, 0.5, 0.4, 0.3, 0.22, 0.16, 0.12].filter(
    (level, index, all) => level <= start && all.indexOf(level) === index,
  );
  let levelIndex = 0;
  let frameCount = 0;
  let windowStart = 0;
  let goodWindows = 0;

  const apply = () => {
    try {
      const {width, height} = getSize();
      if (!width || !height || width <= 0 || height <= 0) return;
      renderer.setPixelRatio(levels[levelIndex]);
      renderer.setSize(width, height, false);
    } catch {
      // Renderer already released during unmount. Nothing to do.
    }
  };

  return {
    feed(now: number) {
      if (!windowStart) {
        windowStart = now;
        frameCount = 0;
        return;
      }
      frameCount += 1;
      const elapsed = now - windowStart;
      if (elapsed < 1500) return;
      const fps = (frameCount * 1000) / elapsed;
      frameCount = 0;
      windowStart = now;
      if (fps < 20 && levelIndex < levels.length - 1) {
        levelIndex = levels.length - 1;
        goodWindows = 0;
        apply();
      } else if (fps < 48 && levelIndex < levels.length - 1) {
        levelIndex += 1;
        goodWindows = 0;
        apply();
      } else if (fps >= 58) {
        goodWindows += 1;
        if (goodWindows >= 8 && levelIndex > 0) {
          levelIndex -= 1;
          goodWindows = 0;
          apply();
        }
      } else {
        goodWindows = 0;
      }
    },
    sync() {
      apply();
    },
    reset() {
      frameCount = 0;
      windowStart = 0;
      goodWindows = 0;
    },
  };
}
