import { useEffect, useRef } from 'react';

// Animation files load on demand, one chunk each, so none of this is in the first download.
const FILES = {
  business: () => import('../lottie/business.json'),
  write: () => import('../lottie/write.json'),
  send: () => import('../lottie/send.json'),
  brand: () => import('../lottie/brand.json'),
  sign: () => import('../lottie/sign.json'),
  number: () => import('../lottie/number.json'),
  guest: () => import('../lottie/guest.json'),
};

// A small decorative animation. It waits until it scrolls into view, then loads the Lottie player
// (about 50 KB gzipped, only on pages that use it) and plays once, holding the last frame.
// With reduced motion it shows the finished frame and never plays. Hovering replays it.
export default function LottieIcon({ name, size = 88 }) {
  const box = useRef(null);
  const anim = useRef(null);

  useEffect(() => {
    const el = box.current;
    let cancelled = false;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    async function start() {
      const [{ default: lottie }, file] = await Promise.all([import('lottie-web/build/player/lottie_light'), FILES[name]()]);
      if (cancelled) return;
      anim.current = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: false,
        autoplay: !reduce,
        animationData: file.default,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
      });
      if (reduce) anim.current.goToAndStop(anim.current.totalFrames - 1, true);
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        start().catch(() => {}); // decoration only: if it fails to load, the box stays empty
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      anim.current?.destroy();
    };
  }, [name]);

  const replay = () => {
    if (anim.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) anim.current.goToAndPlay(0, true);
  };

  return <span ref={box} className="lottie" style={{ width: size, height: size }} aria-hidden="true" onMouseEnter={replay} />;
}
