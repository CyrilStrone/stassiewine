import { useRouterState } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';

type PageTransitionDirection = 'up' | 'forward' | 'back';
type PageTransitionPhase = 'idle' | 'pending' | PageTransitionDirection;

function pathSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

export function getPageTransitionDirection(
  fromPathname: string | null,
  toPathname: string,
): PageTransitionDirection | null {
  if (!fromPathname || fromPathname === toPathname) return null;
  const from = pathSegments(fromPathname);
  const to = pathSegments(toPathname);
  const goingDeeper =
    from.length > 0 && from.length < to.length && from.every((segment, index) => to[index] === segment);
  const goingBack = to.length > 0 && to.length < from.length && to.every((segment, index) => from[index] === to[index]);
  if (goingDeeper) return 'forward';
  if (goingBack) return 'back';
  return 'up';
}

function TransitionFrame({ direction, children }: { direction: PageTransitionDirection | null; children: ReactNode }) {
  // On iOS Safari the first paint of a freshly mounted route can be delayed by layout,
  // so the CSS animation would start late and only its tail would be visible.
  // Keep the new page hidden for one painted frame, then start the animation on the next frame.
  const [phase, setPhase] = useState<PageTransitionPhase>(direction ? 'pending' : 'idle');

  useEffect(() => {
    if (phase !== 'pending' || !direction) return;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setPhase(direction));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [direction, phase]);

  const className =
    phase === 'pending'
      ? 'page-transition page-transition--pending'
      : phase === 'idle'
        ? 'page-transition'
        : `page-transition page-transition--${phase}`;

  return (
    <div
      className={className}
      onAnimationEnd={() => {
        if (phase !== 'pending' && phase !== 'idle') setPhase('idle');
      }}
    >
      {children}
    </div>
  );
}

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const state = useRef<{ pathname: string | null; direction: PageTransitionDirection | null }>({
    pathname: null,
    direction: null,
  });

  if (state.current.pathname !== pathname) {
    const direction =
      state.current.pathname === null ? null : getPageTransitionDirection(state.current.pathname, pathname);
    state.current = { pathname, direction };
  }

  const direction = state.current.direction;
  return (
    <TransitionFrame key={pathname} direction={direction}>
      {children}
    </TransitionFrame>
  );
}
