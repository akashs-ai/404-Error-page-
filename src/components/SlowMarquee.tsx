import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface SlowMarqueeProps {
  items: { text: string; outlined?: boolean }[];
  duration?: number;
  reverse?: boolean;
  reduceMotion: boolean;
  className?: string;
}

export const SlowMarquee: React.FC<SlowMarqueeProps> = ({
  items,
  duration = 30,
  reverse = false,
  reduceMotion,
  className = '',
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    tweenRef.current?.kill();
    gsap.set(track, { xPercent: reverse ? -25 : 0 });

    if (reduceMotion) {
      return;
    }

    const tween = gsap.to(track, {
      xPercent: reverse ? 0 : -25,
      duration,
      repeat: -1,
      ease: 'none',
    });

    tweenRef.current = tween;
    return () => {
      tween.kill();
      tweenRef.current = null;
    };
  }, [duration, reverse, reduceMotion]);

  const handleMouseEnter = () => {
    if (tweenRef.current && !reduceMotion) {
      gsap.to(tweenRef.current, { timeScale: 0.15, duration: 0.5, ease: 'power3.out' });
    }
  };

  const handleMouseLeave = () => {
    if (tweenRef.current && !reduceMotion) {
      gsap.to(tweenRef.current, { timeScale: 1, duration: 0.5, ease: 'power3.out' });
    }
  };

  // Repeat 4x so -25% translation loops seamlessly
  const repeated = [0, 1, 2, 3];

  return (
    <div
      className={`overflow-hidden select-none marquee-fade-mask ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        ref={trackRef}
        className="flex whitespace-nowrap w-max font-valley font-normal uppercase tracking-[0.02em]"
      >
        {repeated.map((copyIdx) => (
          <div key={copyIdx} className="flex items-center shrink-0" aria-hidden={copyIdx > 0}>
            {items.map((item, idx) => (
              <span
                key={`${copyIdx}-${idx}`}
                className={`mr-10 sm:mr-16 inline-flex items-center gap-10 sm:gap-16 ${
                  item.outlined ? 'text-outline-accent' : 'text-[#faf5ec]/90'
                }`}
              >
                <span>{item.text}</span>
                <span className="text-[#e6c79c]/35 text-[0.35em]" aria-hidden="true">
                  ◆
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
