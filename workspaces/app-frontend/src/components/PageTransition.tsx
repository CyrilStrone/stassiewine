import { useRouterState } from '@tanstack/react-router';
import { type ReactNode, useRef } from 'react';

type PageTransitionDirection = 'up' | 'forward' | 'back';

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
  const goingBack = to.length > 0 && to.length < from.length && to.every((segment, index) => from[index] === segment);
  if (goingDeeper) return 'forward';
  if (goingBack) return 'back';
  return 'up';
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
    <div key={pathname} className={direction ? `page-transition page-transition--${direction}` : undefined}>
      {children}
    </div>
  );
}
