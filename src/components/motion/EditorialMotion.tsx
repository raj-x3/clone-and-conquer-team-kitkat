import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';

export const EDITORIAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ClipTextLinesProps {
  lines: string[];
  className?: string;
  lineClassName?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  style?: React.CSSProperties;
  delay?: number;
  stagger?: number;
}

export const ClipTextLines: React.FC<ClipTextLinesProps> = ({
  lines,
  className = '',
  lineClassName = '',
  as = 'h2',
  style,
  delay = 0,
  stagger = 0.09,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-8% 0px -8% 0px' });
  const reduceMotion = useReducedMotion();

  const Tag = as;

  return (
    <div ref={ref}>
      <Tag className={className} style={style}>
        {lines.map((line, i) => (
          <span
            key={`${line}-${i}`}
            className={`block overflow-hidden pb-[0.06em] -mb-[0.06em] ${lineClassName}`}
          >
            <motion.span
              className="block will-change-transform"
              initial={reduceMotion ? false : { y: '108%', opacity: 0.001 }}
              animate={
                reduceMotion || inView
                  ? { y: '0%', opacity: 1 }
                  : { y: '108%', opacity: 0.001 }
              }
              transition={{
                duration: reduceMotion ? 0 : 0.85,
                delay: reduceMotion ? 0 : delay + i * stagger,
                ease: EDITORIAL_EASE,
              }}
            >
              {line}
            </motion.span>
          </span>
        ))}
      </Tag>
    </div>
  );
};

interface EditorialRuleProps {
  className?: string;
  delay?: number;
}

export const EditorialRule: React.FC<EditorialRuleProps> = ({
  className = '',
  delay = 0.1,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-6% 0px -6% 0px' });
  const reduceMotion = useReducedMotion();

  return (
    <div ref={ref} className={`w-full overflow-hidden ${className}`}>
      <motion.div
        className="h-px w-full bg-[#E7E3DC] origin-left will-change-transform"
        initial={reduceMotion ? false : { scaleX: 0 }}
        animate={reduceMotion || inView ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{
          duration: reduceMotion ? 0 : 0.9,
          delay: reduceMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
      />
    </div>
  );
};

interface ImageMaskRevealProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  delay?: number;
  duration?: number;
  children?: React.ReactNode;
}

export const ImageMaskReveal: React.FC<ImageMaskRevealProps> = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  direction = 'up',
  delay = 0.08,
  duration = 1.05,
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-8% 0px -8% 0px' });
  const reduceMotion = useReducedMotion();

  const initialClip =
    direction === 'up'
      ? 'inset(100% 0% 0% 0%)'
      : direction === 'down'
      ? 'inset(0% 0% 100% 0%)'
      : direction === 'left'
      ? 'inset(0% 0% 0% 100%)'
      : 'inset(0% 100% 0% 0%)';

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.div
        className="w-full h-full will-change-[clip-path,transform]"
        initial={
          reduceMotion
            ? false
            : { clipPath: initialClip, scale: 1.08 }
        }
        animate={
          reduceMotion || inView
            ? { clipPath: 'inset(0% 0% 0% 0%)', scale: 1 }
            : { clipPath: initialClip, scale: 1.08 }
        }
        transition={{
          duration: reduceMotion ? 0 : duration,
          delay: reduceMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      </motion.div>
      {children}
    </div>
  );
};

interface CountUpNumberProps {
  value: number;
  suffix?: string;
  durationMs?: number;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  suffix = '',
  durationMs = 950,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-5% 0px -5% 0px' });
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const prevValueRef = useRef<number>(0);
  const hasEnteredRef = useRef<boolean>(false);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }
    if (!inView) {
      setDisplay(0);
      return;
    }

    const startVal = hasEnteredRef.current ? prevValueRef.current : 0;
    hasEnteredRef.current = true;
    const endVal = value;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplay(current);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = endVal;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView, reduceMotion, durationMs]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};

export type ClipMaskVariant =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'vertical-center'
  | 'frame';

interface ClipMaskRevealProps {
  children: React.ReactNode;
  variant?: ClipMaskVariant;
  delay?: number;
  duration?: number;
  className?: string;
  initialScale?: number;
}

const CLIP_INITIAL_MAP: Record<ClipMaskVariant, string> = {
  up: 'inset(100% 0% 0% 0%)',
  down: 'inset(0% 0% 100% 0%)',
  left: 'inset(0% 0% 0% 100%)',
  right: 'inset(0% 100% 0% 0%)',
  'vertical-center': 'inset(50% 0% 50% 0%)',
  frame: 'inset(10% 10% 10% 10%)',
};

export const ClipMaskReveal: React.FC<ClipMaskRevealProps> = ({
  children,
  variant = 'up',
  delay = 0,
  duration = 0.92,
  className = '',
  initialScale = 1.06,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-8% 0px -8% 0px' });
  const reduceMotion = useReducedMotion();
  const initialClip = CLIP_INITIAL_MAP[variant];

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div
        className="w-full h-full will-change-[clip-path,transform]"
        initial={
          reduceMotion
            ? false
            : { clipPath: initialClip, scale: initialScale, opacity: 0.92 }
        }
        animate={
          reduceMotion || inView
            ? { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, opacity: 1 }
            : { clipPath: initialClip, scale: initialScale, opacity: 0.92 }
        }
        transition={{
          duration: reduceMotion ? 0 : duration,
          delay: reduceMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

