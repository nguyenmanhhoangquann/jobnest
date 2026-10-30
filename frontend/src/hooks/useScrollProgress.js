import { useEffect, useRef } from 'react';

/**
 * Writes the element's scroll progress (0 → 1) into the `--p` CSS variable.
 * Tall elements (taller than the viewport) report progress across their pinned range;
 * shorter elements report progress from entering to leaving the viewport.
 */
export function useScrollProgress(onProgress) {
  const ref = useRef(null);
  const callbackRef = useRef(onProgress);
  callbackRef.current = onProgress;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      const pinnedRange = rect.height - viewport;
      const raw = pinnedRange > 40 ? -rect.top / pinnedRange : (viewport - rect.top) / (viewport + rect.height);
      const progress = Math.min(1, Math.max(0, raw));
      element.style.setProperty('--p', progress.toFixed(4));
      callbackRef.current?.(progress);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return ref;
}
