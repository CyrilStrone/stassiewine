import { cn as heroCn } from '@heroui/react';
import { buttonVariants } from '@heroui/styles';
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Eye, EyeOff, X } from '../components/ui/icon';

export type AnyProps = Record<string, any>;

const SPACE: Record<string, string> = {
  xs: '8px',
  sm: '12px',
  md: '16px',
  lg: '24px',
  xl: '32px',
  0: '0',
};

function resolveValue(value: any) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const width = typeof window === 'undefined' ? 1200 : window.innerWidth;
    const order = [
      ['2xl', 1536],
      ['xl', 1280],
      ['lg', 992],
      ['md', 768],
      ['sm', 576],
      ['xs', 480],
      ['base', 0],
    ] as const;
    for (const [key, min] of order) {
      if (width >= min && value[key] !== undefined) return value[key];
    }
    return Object.values(value)[0];
  }
  return value;
}

export function sp(value: any): string | number | undefined {
  const v = resolveValue(value);
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'number') return `${v}px`;
  return SPACE[v] ?? v;
}

function colorVar(value: any): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  if (value.startsWith('var(') || value.startsWith('#') || value.startsWith('rgb')) return value;
  const map: Record<string, string> = {
    dimmed: 'var(--muted)',
    red: 'var(--danger)',
    danger: 'var(--danger)',
    teal: 'var(--success)',
    green: 'var(--success)',
    orange: 'var(--warning)',
    yellow: 'var(--warning)',
    blue: 'var(--accent)',
    grape: 'var(--accent)',
    primary: 'var(--accent)',
  };
  return map[value] ?? value;
}

const STYLE_PROPS: Record<string, string> = {
  w: 'width',
  miw: 'minWidth',
  maw: 'maxWidth',
  h: 'height',
  mih: 'minHeight',
  mah: 'maxHeight',
  p: 'padding',
  px: 'paddingInline',
  py: 'paddingBlock',
  pt: 'paddingTop',
  pb: 'paddingBottom',
  pl: 'paddingLeft',
  pr: 'paddingRight',
  mt: 'marginTop',
  mb: 'marginBottom',
  ml: 'marginLeft',
  mr: 'marginRight',
  mx: 'marginInline',
  my: 'marginBlock',
  top: 'top',
  right: 'right',
  bottom: 'bottom',
  left: 'left',
  inset: 'inset',
  fz: 'fontSize',
  fw: 'fontWeight',
  lh: 'lineHeight',
  tt: 'textTransform',
  ta: 'textAlign',
  gap: 'gap',
  bg: 'background',
  c: 'color',
  pos: 'position',
  opacity: 'opacity',
  radius: 'borderRadius',
};

const SPACING_KEYS = new Set(['p', 'px', 'py', 'pt', 'pb', 'pl', 'pr', 'mt', 'mb', 'ml', 'mr', 'mx', 'my', 'gap']);

const IGNORED_PROPS = new Set([
  'hiddenFrom',
  'visibleFrom',
  'lineClamp',
  'bulletSize',
  'lineWidth',
  'active',
  'withBorder',
  'shadow',
  'grow',
  'padding',
  'radius',
  'fit',
  'position',
  'withinPortal',
  'withArrow',
]);

export function splitProps(props: AnyProps): [AnyProps, CSSProperties] {
  const rest: AnyProps = {};
  const style: AnyProps = { ...(props.style ?? {}) };
  for (const key of Object.keys(props)) {
    if (key === 'style') continue;
    if (IGNORED_PROPS.has(key)) continue;
    if (STYLE_PROPS[key]) {
      const raw = props[key];
      let value = resolveValue(raw);
      if (SPACING_KEYS.has(key)) value = sp(value);
      if (key === 'bg' || key === 'c') value = colorVar(value);
      if (value !== undefined && value !== null) style[STYLE_PROPS[key]] = value;
    } else {
      rest[key] = props[key];
    }
  }
  return [rest, style];
}

export function visibilityClass(props: AnyProps): string {
  const parts: string[] = [];
  const hiddenFrom = props.hiddenFrom;
  const visibleFrom = props.visibleFrom;
  if (hiddenFrom === 'sm') parts.push('sm:hidden');
  else if (visibleFrom === 'sm') parts.push('max-sm:hidden');
  if (hiddenFrom === 'md') parts.push('md:hidden');
  else if (visibleFrom === 'md') parts.push('max-md:hidden');
  if (hiddenFrom === 'lg') parts.push('lg:hidden');
  else if (visibleFrom === 'lg') parts.push('max-lg:hidden');
  return parts.join(' ');
}

export function useResponsiveValue<T>(value: T | Record<string, T>): T {
  const get = () => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value as T;
    const obj = value as Record<string, T>;
    const width = typeof window === 'undefined' ? 1200 : window.innerWidth;
    const order = [
      ['2xl', 1536],
      ['xl', 1280],
      ['lg', 992],
      ['md', 768],
      ['sm', 576],
      ['xs', 480],
      ['base', 0],
    ] as const;
    for (const [key, min] of order) {
      if (width >= min && obj[key] !== undefined) return obj[key];
    }
    return Object.values(obj)[0];
  };
  const [resolved, setResolved] = useState<T>(get);
  useEffect(() => {
    const onResize = () => setResolved(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  });
  return resolved;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

export const cn = cx;

export function Stack(props: AnyProps) {
  const { className, children, align, justify, gap = 'md', ...raw } = props;
  const [rest, style] = splitProps({ ...raw, gap, className, children });
  const resolvedAlign = resolveValue(align);
  return (
    <div
      {...rest}
      className={cx('flex flex-col', visibilityClass(props), className)}
      style={{
        ...style,
        alignItems: resolvedAlign,
        justifyContent: resolveValue(justify),
      }}
    >
      {children}
    </div>
  );
}

export function Group(props: AnyProps) {
  const { className, children, align = 'center', justify, wrap = 'wrap', gap = 'md', grow, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, gap, className, children });
  const resolvedAlign = resolveValue(align);
  const resolvedWrap = resolveValue(wrap);
  return (
    <div
      {...rest}
      className={cx(
        'flex flex-row',
        grow && 'items-stretch [&>*]:min-w-0 [&>*]:flex-1',
        visibilityClass(props),
        className,
      )}
      style={{
        ...style,
        alignItems: resolvedAlign,
        justifyContent: resolveValue(justify),
        flexWrap: resolvedWrap === 'nowrap' ? 'nowrap' : 'wrap',
      }}
    >
      {children}
    </div>
  );
}

export function Center(props: AnyProps) {
  const { className, children, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, className, children });
  return (
    <div {...rest} className={cx('flex items-center justify-center', className)} style={style}>
      {children}
    </div>
  );
}

export function Container(props: AnyProps) {
  const { className, children, size = 1400, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, className, children });
  return (
    <div
      {...rest}
      className={cx('mx-auto w-full px-4', className)}
      style={{ ...style, maxWidth: typeof size === 'number' ? size : size }}
    >
      {children}
    </div>
  );
}

export function SimpleGrid(props: AnyProps) {
  const { className, children, cols = 1, spacing = 'md', ...raw } = props;
  const [rest, style] = splitProps({ ...raw, className, children });
  const resolvedCols = useResponsiveValue<number>(cols);
  const resolvedSpacing = sp(spacing);
  return (
    <div
      {...rest}
      className={cx('grid', className)}
      style={{
        ...style,
        gridTemplateColumns: `repeat(${Number(resolvedCols) || 1}, minmax(0, 1fr))`,
        gap: style.gap ?? resolvedSpacing,
      }}
    >
      {children}
    </div>
  );
}

function GridCol(props: AnyProps) {
  const { className, children, span = 12, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, className, children });
  const resolvedSpan = useResponsiveValue<any>(span);
  const spanStyle =
    typeof resolvedSpan === 'number'
      ? { gridColumn: `span ${resolvedSpan} / span ${resolvedSpan}` }
      : resolvedSpan && typeof resolvedSpan === 'object'
        ? { gridColumn: `${resolvedSpan.start} / ${resolvedSpan.end}` }
        : {};
  return (
    <div {...rest} className={cx('min-w-0', className)} style={{ ...style, ...spanStyle }}>
      {children}
    </div>
  );
}

export const Grid: any = (props: AnyProps) => {
  const { className, children, gap = 'md', ...raw } = props;
  const [rest, style] = splitProps({ ...raw, className, children });
  return (
    <div {...rest} className={cx('grid grid-cols-12', className)} style={{ ...style, gap: style.gap ?? sp(gap) }}>
      {children}
    </div>
  );
};
Grid.Col = GridCol;

export function Paper(props: AnyProps) {
  const { className, children, withBorder = false, shadow, component, padding, ...raw } = props;
  const [rest, style] = splitProps(raw);
  if (padding !== undefined) (style as AnyProps).padding = sp(padding);
  const Comp: any = component ?? 'div';
  return (
    <Comp
      {...rest}
      className={cx(
        'rounded-xl bg-[var(--surface)] text-[var(--surface-foreground)]',
        withBorder && 'border border-[var(--border)]',
        shadow && 'shadow-[var(--surface-shadow)]',
        visibilityClass(props),
        className,
      )}
      style={style}
    >
      {children}
    </Comp>
  );
}

export function Card(props: AnyProps) {
  return <Paper {...props} />;
}

export function Text(props: AnyProps) {
  const { className, children, component, size, c, ta, fw, tt, lineClamp, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, c, ta, fw, tt });
  const Comp: any = component ?? 'span';
  const clampStyle =
    lineClamp !== undefined
      ? {
          display: '-webkit-box',
          WebkitLineClamp: resolveValue(lineClamp),
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }
      : {};
  return (
    <Comp
      {...rest}
      className={cx('text-[var(--foreground)]', visibilityClass(props), className)}
      style={{
        ...style,
        ...clampStyle,
        fontSize: style.fontSize ?? (size === 'xs' ? '0.75rem' : size === 'sm' ? '0.875rem' : undefined),
        ...(c === 'dimmed' ? { color: 'var(--muted)' } : {}),
      }}
    >
      {children}
    </Comp>
  );
}

export function Title(props: AnyProps) {
  const { className, children, order = 2, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const level = Math.min(6, Math.max(1, Number(order) || 2));
  const Comp: any = `h${level}`;
  const sizes: Record<number, string> = {
    1: '2rem',
    2: '1.75rem',
    3: '1.35rem',
    4: '1.1rem',
    5: '0.975rem',
    6: '0.875rem',
  };
  return (
    <Comp
      {...rest}
      className={cx('m-0 font-semibold tracking-tight text-[var(--foreground)]', className)}
      style={{ ...style, fontSize: style.fontSize ?? sizes[level] }}
    >
      {children}
    </Comp>
  );
}

const colorStyles: Record<string, { bg: string; text?: string }> = {
  accent: { bg: 'var(--accent-soft)', text: 'var(--accent-soft-foreground)' },
  teal: { bg: 'var(--success-soft)', text: 'var(--success-soft-foreground)' },
  green: { bg: 'var(--success-soft)', text: 'var(--success-soft-foreground)' },
  orange: { bg: 'var(--warning-soft)', text: 'var(--warning-soft-foreground)' },
  yellow: { bg: 'var(--warning-soft)', text: 'var(--warning-soft-foreground)' },
  red: { bg: 'var(--danger-soft)', text: 'var(--danger-soft-foreground)' },
  pink: { bg: 'var(--danger-soft)', text: 'var(--danger-soft-foreground)' },
  blue: { bg: 'var(--accent-soft)', text: 'var(--accent-soft-foreground)' },
  cyan: { bg: 'var(--accent-soft)', text: 'var(--accent-soft-foreground)' },
  grape: { bg: 'var(--accent-soft)', text: 'var(--accent-soft-foreground)' },
  gray: { bg: 'var(--default)', text: 'var(--default-foreground)' },
};

export function Badge(props: AnyProps) {
  const { className, children, variant = 'light', color = 'accent', size = 'sm', tt, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const c = color === 'primary' ? 'accent' : color;
  const palette = colorStyles[c] ?? colorStyles.accent;
  const styles: CSSProperties =
    variant === 'outline'
      ? { background: 'transparent', color: palette.text ?? 'var(--foreground)', border: '1px solid var(--border)' }
      : variant === 'filled'
        ? {
            background: c === 'red' ? 'var(--danger)' : c === 'teal' ? 'var(--success)' : 'var(--accent)',
            color: 'var(--accent-foreground)',
          }
        : variant === 'white'
          ? { background: 'var(--white)', color: 'var(--accent-soft-foreground)' }
          : { background: palette.bg, color: palette.text };
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold leading-none',
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs',
        tt === 'none' && 'normal-case',
        className,
      )}
      style={{ ...style, ...styles, ...(tt === 'none' ? { textTransform: 'none' } : {}) }}
    >
      {children}
    </span>
  );
}

export function Alert(props: AnyProps) {
  const { className, children, color = 'accent', variant, title, p, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, p });
  const palette = colorStyles[color === 'red' ? 'red' : color] ?? colorStyles.accent;
  return (
    <div
      {...rest}
      role='alert'
      className={cx('rounded-lg border p-3 text-sm', className)}
      style={{
        ...style,
        background: variant === 'light' ? palette.bg : 'var(--surface)',
        color: palette.text ?? 'var(--foreground)',
        borderColor: 'var(--border)',
      }}
    >
      {title && <div className='mb-1 font-semibold'>{title}</div>}
      {children}
    </div>
  );
}

function mapHeroVariant(variant: any, color: any) {
  if (color === 'red') return variant === 'subtle' || variant === 'transparent' ? 'ghost' : 'danger-soft';
  if (variant === 'filled' || variant === 'white' || !variant) return 'primary';
  if (variant === 'light') return 'secondary';
  if (variant === 'subtle' || variant === 'transparent') return 'ghost';
  if (variant === 'outline' || variant === 'default') return 'outline';
  return 'primary';
}

export function Button(props: AnyProps) {
  const {
    className,
    children,
    variant = 'filled',
    color,
    size = 'sm',
    leftSection,
    rightSection,
    loading,
    disabled,
    fullWidth,
    component,
    type = 'button',
    ...raw
  } = props;
  const [rest, style] = splitProps(raw);
  const heroVariant = mapHeroVariant(variant, color);
  const heroSize = size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm';
  const classes = heroCn(
    buttonVariants({ variant: heroVariant as any, size: heroSize as any, fullWidth: Boolean(fullWidth) }),
    size === 'xs' && '!h-8 !px-2.5 !text-xs',
    className,
  );
  const content = (
    <>
      {loading && (
        <span className='mr-1 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent' />
      )}
      {leftSection}
      {children}
      {rightSection}
    </>
  );
  if (component) {
    const Comp: any = component;
    const { to, params, search, href, target, rel, ...compRest } = rest;
    const extra = component === 'a' ? { href, target, rel } : { to, params, search };
    return (
      <Comp {...compRest} {...extra} className={classes} style={style}>
        {content}
      </Comp>
    );
  }
  return (
    <button {...rest} type={type} disabled={Boolean(disabled || loading)} className={classes} style={style}>
      {content}
    </button>
  );
}

export function ActionIcon(props: AnyProps) {
  const { className, children, variant = 'subtle', color, size = 'md', loading, disabled, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const heroVariant = mapHeroVariant(variant, color);
  const dim = size === 'xs' ? 'h-8 w-8' : size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-11 w-11' : 'h-10 w-10';
  return (
    <button
      {...rest}
      type={rest.type ?? 'button'}
      disabled={Boolean(disabled || loading)}
      className={cx(
        buttonVariants({ variant: heroVariant as any, isIconOnly: true, size: 'sm' as any }),
        dim,
        'inline-flex shrink-0 items-center justify-center rounded-full p-0',
        className,
      )}
      style={style}
    >
      {loading ? (
        <span className='inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent' />
      ) : (
        children
      )}
    </button>
  );
}

export function Loader(props: AnyProps) {
  const { size = 'md', className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const px = size === 'xs' ? 14 : size === 'sm' ? 18 : size === 'lg' ? 32 : size === 'xl' ? 40 : 24;
  return (
    <span
      {...rest}
      role='status'
      className={cx(
        'inline-block animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]',
        className,
      )}
      style={{ ...style, width: px, height: px }}
    />
  );
}

export function Divider(props: AnyProps) {
  const { className, orientation = 'horizontal', label, labelPosition, ...raw } = props;
  const [rest, style] = splitProps(raw);
  if (orientation === 'vertical') {
    return (
      <span
        {...rest}
        className={cx('mx-2 inline-block w-px self-stretch bg-[var(--border)]', className)}
        style={style}
      />
    );
  }
  if (label) {
    return (
      <div
        {...rest}
        className={cx('my-2 flex items-center gap-3 text-xs text-[var(--muted)]', className)}
        style={style}
      >
        <span className='h-px flex-1 bg-[var(--border)]' />
        <span>{label}</span>
        {labelPosition !== 'left' && <span className='h-px flex-1 bg-[var(--border)]' />}
      </div>
    );
  }
  return <hr {...rest} className={cx('my-2 border-0 border-t border-[var(--border)]', className)} style={style} />;
}

export function AspectRatio(props: AnyProps) {
  const { ratio = 1, children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div
      {...rest}
      className={cx('relative w-full overflow-hidden', className)}
      style={{ ...style, aspectRatio: String(ratio) }}
    >
      {children}
    </div>
  );
}

export function Image(props: AnyProps) {
  const { className, alt, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return <img {...rest} alt={alt ?? ''} className={cx('block max-w-full', className)} style={style} />;
}

export function Avatar(props: AnyProps) {
  const { children, className, size = 'md', color, radius, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const dim = size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm';
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex items-center justify-center font-semibold',
        dim,
        radius === 'xl' ? 'rounded-full' : 'rounded-lg',
        className,
      )}
      style={{ ...style, background: 'var(--accent)', color: 'var(--accent-foreground)' }}
    >
      {children}
    </span>
  );
}

export function ThemeIcon(props: AnyProps) {
  const { children, className, size = 'md', color, variant, radius, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'xl' ? 'h-12 w-12' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex shrink-0 items-center justify-center',
        dim,
        radius === 'xl' ? 'rounded-full' : 'rounded-lg',
        className,
      )}
      style={{ ...style, background: 'var(--accent-soft)', color: 'var(--accent-soft-foreground)' }}
    >
      {children}
    </span>
  );
}

export function Progress(props: AnyProps) {
  const { value = 0, color, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div
      {...rest}
      className={cx('h-2 w-full overflow-hidden rounded-full bg-[var(--default)]', className)}
      style={style}
    >
      <div
        className='h-full rounded-full transition-all'
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          background: color === 'red' ? 'var(--danger)' : 'var(--accent)',
        }}
      />
    </div>
  );
}

export function ColorSwatch(props: AnyProps) {
  const { color, size = 28, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const Comp: any = rest.component ?? 'span';
  const { component, ...compRest } = rest;
  return (
    <Comp
      {...compRest}
      className={cx('inline-block shrink-0 rounded-full border border-black/10', className)}
      style={{ ...style, width: size, height: size, background: color }}
    />
  );
}

export function Burger(props: AnyProps) {
  const { opened, onClick, className, 'aria-label': ariaLabel, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <button
      {...rest}
      type='button'
      aria-label={ariaLabel}
      aria-expanded={opened}
      onClick={onClick}
      className={cx(
        'inline-flex h-9 w-9 flex-col items-center justify-center gap-1 rounded-lg',
        visibilityClass(props),
        className,
      )}
      style={style}
    >
      <span className={cx('h-0.5 w-5 bg-current transition', opened && 'translate-y-1.5 rotate-45')} />
      <span className={cx('h-0.5 w-5 bg-current transition', opened && 'opacity-0')} />
      <span className={cx('h-0.5 w-5 bg-current transition', opened && '-translate-y-1.5 -rotate-45')} />
    </button>
  );
}

export function Anchor(props: AnyProps) {
  const { className, children, component, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const Comp: any = component ?? 'a';
  return (
    <Comp {...rest} className={cx('text-[var(--accent)] underline-offset-2 hover:underline', className)} style={style}>
      {children}
    </Comp>
  );
}

export function Collapse(props: AnyProps) {
  const { expanded, children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  if (!expanded) return null;
  return (
    <div {...rest} className={className} style={style}>
      {children}
    </div>
  );
}

export function ScrollArea(props: AnyProps) {
  const { children, className, mah, ...raw } = props;
  const [rest, style] = splitProps({ ...raw, mah });
  return (
    <div {...rest} className={cx('overflow-auto', className)} style={style}>
      {children}
    </div>
  );
}

export function Table(props: AnyProps) {
  const {
    children,
    className,
    withTableBorder,
    withColumnBorders,
    striped,
    highlightOnHover,
    verticalSpacing,
    horizontalSpacing,
    ...raw
  } = props;
  const [rest, style] = splitProps(raw);
  return (
    <table {...rest} className={cx('w-full border-collapse text-sm', className)} style={style}>
      {children}
    </table>
  );
}
Table.ScrollContainer = (props: AnyProps) => {
  const { children, minWidth, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div {...rest} className={cx('overflow-x-auto', className)} style={{ ...style, minWidth }}>
      {children}
    </div>
  );
};
Table.Thead = (props: AnyProps) => {
  const { children, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <thead {...rest} style={style}>
      {children}
    </thead>
  );
};
Table.Tbody = (props: AnyProps) => {
  const { children, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <tbody {...rest} style={style}>
      {children}
    </tbody>
  );
};
Table.Tr = (props: AnyProps) => {
  const { children, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <tr {...rest} className={cx('border-b border-[var(--border)]', props.className)} style={style}>
      {children}
    </tr>
  );
};
Table.Th = (props: AnyProps) => {
  const { children, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <th
      {...rest}
      className={cx('px-2 py-2 text-left text-xs font-semibold text-[var(--muted)]', props.className)}
      style={style}
    >
      {children}
    </th>
  );
};
Table.Td = (props: AnyProps) => {
  const { children, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <td {...rest} className={cx('px-2 py-2 align-middle', props.className)} style={style}>
      {children}
    </td>
  );
};

export function Stepper(props: AnyProps) {
  const { children, active = 0, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const steps = Array.isArray(children) ? children : [children];
  return (
    <div
      {...rest}
      className={cx('flex w-full flex-wrap items-center gap-2', visibilityClass(props), className)}
      style={style}
    >
      {steps.map((step: any, index: number) => {
        const done = index < active;
        const current = index === active;
        return (
          <div
            key={index}
            className={cx(
              'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition',
              current
                ? 'border-transparent bg-[var(--accent)] font-semibold text-[var(--accent-foreground)]'
                : done
                  ? 'border-[var(--border)] bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                  : 'border-[var(--border)] text-[var(--muted)]',
            )}
          >
            <span
              className={cx(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                current
                  ? 'bg-white/20 text-[var(--accent-foreground)]'
                  : done
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'bg-[var(--default)]',
              )}
            >
              {done ? <Check size={12} /> : index + 1}
            </span>
            <span className='truncate'>{step?.props?.label}</span>
          </div>
        );
      })}
    </div>
  );
}
Stepper.Step = (_props: AnyProps) => null;

export function Timeline(props: AnyProps) {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div {...rest} className={cx('relative flex flex-col gap-4', className)} style={style}>
      {children}
    </div>
  );
}
Timeline.Item = (props: AnyProps) => {
  const { children, bullet, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div {...rest} className={cx('relative flex gap-3', className)} style={style}>
      <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'>
        {bullet}
      </span>
      <div className='min-w-0 flex-1 pb-2'>{children}</div>
    </div>
  );
};

export function List(props: AnyProps) {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <ul {...rest} className={cx('m-0 flex list-none flex-col gap-1 p-0', className)} style={style}>
      {children}
    </ul>
  );
}
List.Item = (props: AnyProps) => {
  const { children, className, icon, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <li {...rest} className={cx('flex items-start gap-2 text-sm', className)} style={style}>
      {icon}
      <span>{children}</span>
    </li>
  );
};

export function Overlay(props: AnyProps) {
  const { className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return <div {...rest} className={cx('fixed inset-0 z-40 bg-black/40', className)} style={style} />;
}

export function Tooltip(props: AnyProps) {
  const { children, label } = props;
  return (
    <span title={typeof label === 'string' ? label : undefined} className='inline-flex'>
      {children}
    </span>
  );
}

// --- Modal ---
export function Modal(props: AnyProps) {
  const { opened, onClose, title, children, size, fullScreen, closeOnClickOutside = true, centered, ...raw } = props;
  const [rest, style] = splitProps(raw);
  useEffect(() => {
    if (!opened) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [opened, onClose]);
  if (!opened || typeof document === 'undefined') return null;
  const maxWidth = fullScreen
    ? '100vw'
    : size === 'xl'
      ? '1120px'
      : size === 'lg'
        ? '880px'
        : size === 'sm'
          ? '420px'
          : '560px';
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: modal backdrop closes on click
    <div
      className='ui-overlay-in fixed inset-0 z-[100] flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-6'
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && closeOnClickOutside) onClose?.();
      }}
    >
      <div
        {...rest}
        role='dialog'
        aria-modal='true'
        className={cx(
          'ui-modal-panel flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-[var(--border)] bg-[var(--overlay)] text-[var(--overlay-foreground)] shadow-[var(--overlay-shadow)] sm:max-h-[92vh] sm:max-w-[var(--modal-max-width)] sm:rounded-2xl sm:border-b',
          fullScreen && 'h-[100dvh] max-h-none rounded-none border-0 sm:rounded-none',
        )}
        style={{ ...style, width: fullScreen ? '100vw' : '100%', ['--modal-max-width' as any]: maxWidth }}
      >
        {!fullScreen && (
          <div className='mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-[var(--border)] sm:hidden' />
        )}
        {(title !== undefined || onClose) && (
          <div className='flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4'>
            <div className='min-w-0 text-base font-semibold [overflow-wrap:anywhere]'>{title}</div>
            {onClose && (
              <button
                type='button'
                onClick={onClose}
                aria-label='Close'
                className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--default)] hover:text-[var(--foreground)]'
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className='min-h-0 flex-1 overflow-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6'>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// --- Menu ---
const MenuCtx = createContext<AnyProps>({});
export function Menu(props: AnyProps) {
  const { children, position, withinPortal, ...raw } = props;
  const [opened, setOpened] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!opened) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpened(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [opened]);
  const [rest, style] = splitProps(raw);
  return (
    <MenuCtx.Provider value={{ opened, close: () => setOpened(false), toggle: () => setOpened((v) => !v) }}>
      <div ref={ref} className='relative inline-flex' {...rest} style={style}>
        {children}
      </div>
    </MenuCtx.Provider>
  );
}
Menu.Target = (props: AnyProps) => {
  const { children } = props;
  const ctx = useContext(MenuCtx);
  if (!children) return null;
  const child = Array.isArray(children) ? children[0] : children;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: menu trigger wraps an existing action button
    // biome-ignore lint/a11y/useSemanticElements: wrapper cannot be a button because it contains another button
    <span
      role='button'
      tabIndex={0}
      className='inline-flex cursor-pointer'
      onClick={(event) => {
        event.stopPropagation();
        ctx.toggle?.();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          ctx.toggle?.();
        }
      }}
    >
      {child}
    </span>
  );
};
Menu.Dropdown = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const ctx = useContext(MenuCtx);
  const [rest, style] = splitProps(raw);
  if (!ctx.opened) return null;
  return (
    <div
      {...rest}
      className={cx(
        'absolute right-0 top-full z-[80] mt-1 min-w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-1 text-[var(--overlay-foreground)] shadow-[var(--overlay-shadow)]',
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
};
Menu.Item = (props: AnyProps) => {
  const { children, leftSection, onClick, className, color, ...raw } = props;
  const ctx = useContext(MenuCtx);
  const [rest, style] = splitProps(raw);
  return (
    <button
      {...rest}
      type='button'
      onClick={(event) => {
        onClick?.(event);
        ctx.close?.();
      }}
      className={cx(
        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--default)]',
        color === 'red' && 'text-[var(--danger)]',
        className,
      )}
      style={style}
    >
      {leftSection}
      {children}
    </button>
  );
};
Menu.Label = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div {...rest} className={cx('px-3 py-1.5 text-xs text-[var(--muted)]', className)} style={style}>
      {children}
    </div>
  );
};
Menu.Divider = () => <div className='my-1 h-px bg-[var(--border)]' />;

// --- Form fields ---
const inputClass = 'ui-input';

function FieldShell(props: AnyProps) {
  const { label, description, error, required, withAsterisk, children, className, style, id, ...raw } = props;
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div {...raw} className={cx('flex w-full min-w-0 flex-col gap-1.5', className)} style={style}>
      {label !== undefined && (
        <label htmlFor={inputId} className='text-sm font-medium text-[var(--foreground)]'>
          {label}
          {(required || withAsterisk) && <span className='text-[var(--danger)]'> *</span>}
        </label>
      )}
      {children({ id: inputId })}
      {description && <div className='text-xs leading-snug text-[var(--muted)]'>{description}</div>}
      {error && <div className='text-xs text-[var(--danger)]'>{error}</div>}
    </div>
  );
}

export function TextInput(props: AnyProps) {
  const { label, description, error, required, withAsterisk, leftSection, rightSection, className, style, id, ...raw } =
    props;
  const [rest, inputStyle] = splitProps(raw);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={style}
    >
      {({ id: inputId }) => (
        <div className='relative flex w-full items-center'>
          {leftSection && (
            <span className='pointer-events-none absolute left-3 flex text-[var(--muted)]'>{leftSection}</span>
          )}
          <input
            {...rest}
            id={inputId}
            className={cx(inputClass, leftSection && 'pl-9', rightSection && 'pr-9')}
            style={inputStyle}
          />
          {rightSection && <span className='absolute right-3 flex text-[var(--muted)]'>{rightSection}</span>}
        </div>
      )}
    </FieldShell>
  );
}

export function PasswordInput(props: AnyProps) {
  const { visible, onVisibilityChange, ...rest } = props;
  const [show, setShow] = useState(false);
  const shown = visible ?? show;
  return (
    <TextInput
      {...rest}
      type={shown ? 'text' : 'password'}
      rightSection={
        <button
          type='button'
          tabIndex={-1}
          className='text-xs text-[var(--muted)]'
          onClick={() => {
            setShow((v) => !v);
            onVisibilityChange?.(!shown);
          }}
        >
          {shown ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
    />
  );
}

export function Textarea(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    autosize,
    minRows,
    maxRows,
    className,
    style,
    id,
    ...raw
  } = props;
  const [rest, inputStyle] = splitProps(raw);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={style}
    >
      {({ id: inputId }) => (
        <textarea
          {...rest}
          id={inputId}
          rows={minRows ?? 3}
          className={cx(inputClass, 'min-h-20 resize-y py-2')}
          style={inputStyle}
        />
      )}
    </FieldShell>
  );
}

export function NumberInput(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    min,
    max,
    step,
    decimalScale,
    allowDecimal,
    precision,
    className,
    style,
    id,
    onChange,
    value,
    ...raw
  } = props;
  const [rest, inputStyle] = splitProps(raw);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={style}
    >
      {({ id: inputId }) => (
        <input
          {...rest}
          id={inputId}
          type='text'
          inputMode={allowDecimal === false || decimalScale === 0 ? 'numeric' : 'decimal'}
          value={value ?? ''}
          onChange={(event) => onChange?.(event.currentTarget.value)}
          className={inputClass}
          style={inputStyle}
        />
      )}
    </FieldShell>
  );
}

function normalizeOptions(data: any[] = []) {
  return data.map((item) =>
    typeof item === 'string'
      ? { value: item, label: item }
      : { value: String(item.value), label: item.label ?? String(item.value), disabled: item.disabled },
  );
}

function useAnchoredDropdown(open: boolean, anchorRef: any, dropdownRef: any) {
  const [position, setPosition] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.max(rect.width, 180);
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - width - 8));
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const placeAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(320, placeAbove ? spaceAbove : spaceBelow));
    if (placeAbove) {
      setPosition({ left, bottom: viewportHeight - rect.top + 6, width, maxHeight });
    } else {
      setPosition({ left, top: rect.bottom + 6, width, maxHeight });
    }
  }, [anchorRef]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScroll = (event: Event) => {
      if (dropdownRef.current?.contains(event.target as Node)) return;
      updatePosition();
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, updatePosition, dropdownRef]);

  return { position, updatePosition };
}

export function NativeSelect(props: AnyProps) {
  const { label, description, error, required, withAsterisk, data = [], className, style, id, ...raw } = props;
  const [rest, inputStyle] = splitProps(raw);
  const options = normalizeOptions(data);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={{ ...style, ...inputStyle }}
    >
      {({ id: inputId }) => (
        <div className='relative w-full'>
          <select {...rest} id={inputId} className={cx(inputClass, 'appearance-none pr-9')}>
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className='pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]'
          />
        </div>
      )}
    </FieldShell>
  );
}

export function Select(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    data = [],
    value,
    onChange,
    placeholder,
    clearable,
    searchable,
    nothingFoundMessage,
    allowDeselect,
    disabled,
    leftSection,
    renderOption,
    className,
    style,
    id,
    ...raw
  } = props;
  const options = normalizeOptions(data);
  const [opened, setOpened] = useState(false);
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(rect.width, 180);
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - width - 8));
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const placeAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(320, placeAbove ? spaceAbove : spaceBelow));
    if (placeAbove) {
      setPosition({ left, bottom: viewportHeight - rect.top + 6, width, maxHeight });
    } else {
      setPosition({ left, top: rect.bottom + 6, width, maxHeight });
    }
  }, []);

  useEffect(() => {
    if (!opened) return;
    updatePosition();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || dropdownRef.current?.contains(target)) return;
      setOpened(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpened(false);
    };
    const onScroll = (event: Event) => {
      if (dropdownRef.current?.contains(event.target as Node)) return;
      updatePosition();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [opened, updatePosition]);

  useEffect(() => {
    if (!opened) setSearch('');
  }, [opened]);

  const query = search.trim().toLowerCase();
  const filtered = query ? options.filter((o) => o.label.toLowerCase().includes(query)) : options;
  const pick = (next: string | null) => {
    onChange?.(next);
    setOpened(false);
  };
  const [, styleProps] = splitProps(raw);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={{ ...style, ...styleProps }}
    >
      {({ id: inputId }) => (
        <div ref={ref} className='relative w-full'>
          <button
            ref={triggerRef}
            type='button'
            id={inputId}
            disabled={disabled}
            onClick={() => {
              if (!opened) updatePosition();
              setOpened((v) => !v);
            }}
            className={cx(
              inputClass,
              'flex items-center justify-between gap-2 text-left',
              disabled && 'cursor-not-allowed opacity-50',
              opened && 'border-[var(--accent)]',
            )}
          >
            <span className='flex min-w-0 items-center gap-2'>
              {leftSection}
              <span className={cx('truncate', !selected && 'text-[var(--field-placeholder)]')}>
                {selected?.label ?? placeholder ?? ''}
              </span>
            </span>
            <span className='flex items-center gap-1 text-[var(--muted)]'>
              {clearable && selected && (
                <button
                  type='button'
                  onClick={(event) => {
                    event.stopPropagation();
                    pick(null);
                  }}
                  className='px-1'
                >
                  <X size={14} />
                </button>
              )}
              <ChevronDown
                size={16}
                className={cx('shrink-0 transition-transform', opened && 'rotate-180 text-[var(--accent)]')}
              />
            </span>
          </button>
          {opened &&
            position &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={dropdownRef}
                style={{
                  position: 'fixed',
                  left: position.left,
                  top: position.top,
                  bottom: position.bottom,
                  width: position.width,
                  maxHeight: position.maxHeight,
                  zIndex: 120,
                }}
                className='ui-overlay-in overflow-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-1 text-[var(--overlay-foreground)] shadow-[var(--overlay-shadow)]'
              >
                {searchable && (
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    placeholder={placeholder ?? ''}
                    className={cx(inputClass, 'mb-1')}
                  />
                )}
                {filtered.length === 0 && (
                  <div className='px-3 py-2 text-sm text-[var(--muted)]'>{nothingFoundMessage ?? '—'}</div>
                )}
                {filtered.map((option) => {
                  const checked = option.value === value;
                  const content = renderOption ? renderOption({ option, checked }) : option.label;
                  return (
                    <button
                      key={option.value}
                      type='button'
                      disabled={option.disabled}
                      onClick={() => pick(allowDeselect && checked ? null : option.value)}
                      className={cx(
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[var(--default)]',
                        checked && 'bg-[var(--accent-soft)] font-medium text-[var(--accent-soft-foreground)]',
                        option.disabled && 'cursor-not-allowed opacity-50',
                      )}
                    >
                      <span className='min-w-0 flex-1'>{content}</span>
                      {checked && !renderOption && <Check size={16} className='shrink-0' />}
                    </button>
                  );
                })}
              </div>,
              document.body,
            )}
        </div>
      )}
    </FieldShell>
  );
}

export function Autocomplete(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    data = [],
    value,
    onChange,
    onFocus,
    onKeyDown,
    className,
    style,
    id,
    ...raw
  } = props;
  const [rest, inputStyle] = splitProps(raw);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { position, updatePosition } = useAnchoredDropdown(open, inputRef, dropdownRef);
  const options = normalizeOptions(data);
  const query = String(value ?? '')
    .trim()
    .toLowerCase();
  const filtered = (query ? options.filter((option) => option.label.toLowerCase().includes(query)) : options).slice(
    0,
    50,
  );

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || dropdownRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={style}
    >
      {({ id: inputId }) => (
        <div ref={ref} className='relative w-full'>
          <input
            {...rest}
            ref={inputRef}
            id={inputId}
            value={value ?? ''}
            autoComplete='off'
            className={inputClass}
            style={inputStyle}
            onChange={(event) => {
              if (!open) updatePosition();
              onChange?.(event.currentTarget.value);
            }}
            onFocus={(event) => {
              updatePosition();
              setOpen(true);
              onFocus?.(event);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setOpen(false);
              onKeyDown?.(event);
            }}
          />
          {open &&
            filtered.length > 0 &&
            position &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={dropdownRef}
                style={{
                  position: 'fixed',
                  left: position.left,
                  top: position.top,
                  bottom: position.bottom,
                  width: position.width,
                  maxHeight: position.maxHeight,
                  zIndex: 120,
                }}
                className='ui-overlay-in overflow-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-1 text-[var(--overlay-foreground)] shadow-[var(--overlay-shadow)]'
              >
                {filtered.map((option) => (
                  <button
                    key={option.value}
                    type='button'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange?.(option.value);
                      setOpen(false);
                    }}
                    className={cx(
                      'flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[var(--default)]',
                      option.value === value && 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>,
              document.body,
            )}
        </div>
      )}
    </FieldShell>
  );
}

export function TagsInput(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    data = [],
    value = [],
    onChange,
    maxTags,
    placeholder,
    disabled,
    className,
    style,
    id,
    ...raw
  } = props;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { position, updatePosition } = useAnchoredDropdown(open, fieldRef, dropdownRef);
  const options = normalizeOptions(data);
  const query = text.trim().toLowerCase();
  const full = Boolean(maxTags && value.length >= maxTags);
  const suggestions = options
    .filter(
      (option) => !value.includes(option.value) && (!query || option.label.toLowerCase().includes(query)) && !full,
    )
    .slice(0, 50);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || dropdownRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const add = (rawValue: string) => {
    const parts = rawValue
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...value];
    for (const part of parts) {
      if (!next.includes(part) && (!maxTags || next.length < maxTags)) next.push(part);
    }
    onChange?.(next);
    setText('');
  };
  const remove = (item: string) => onChange?.(value.filter((v: string) => v !== item));
  const [rest, styleProps] = splitProps(raw);
  return (
    <FieldShell
      label={label}
      description={description}
      error={error}
      required={required}
      withAsterisk={withAsterisk}
      id={id}
      className={className}
      style={style}
    >
      {({ id: inputId }) => (
        <div ref={ref} className='relative w-full'>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: clicking the wrapper focuses its input */}
          <div
            {...rest}
            ref={fieldRef}
            onClick={() => inputRef.current?.focus()}
            className={cx(
              'ui-input flex min-h-10 flex-wrap items-center gap-1.5',
              error && 'border-[var(--danger)]',
              disabled && 'cursor-not-allowed opacity-50',
              open && 'border-[var(--accent)]',
            )}
            style={styleProps}
          >
            {value.map((item: string) => (
              <span
                key={item}
                className='inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-soft-foreground)]'
              >
                {item}
                <button
                  type='button'
                  disabled={disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    remove(item);
                  }}
                  aria-label='remove'
                  className='rounded-full p-0.5 transition hover:bg-[var(--accent)]/15'
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              id={inputId}
              value={text}
              disabled={disabled}
              placeholder={value.length === 0 ? placeholder : undefined}
              className='min-w-24 flex-1 border-0 bg-transparent p-0 text-base outline-none'
              onChange={(event) => {
                if (!open) updatePosition();
                setText(event.currentTarget.value);
                setOpen(true);
              }}
              onFocus={() => {
                updatePosition();
                setOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ',') {
                  event.preventDefault();
                  add(text);
                } else if (event.key === 'Backspace' && !text && value.length > 0) {
                  onChange?.(value.slice(0, -1));
                } else if (event.key === 'Escape') {
                  setOpen(false);
                }
              }}
              onBlur={() => add(text)}
            />
          </div>
          {open &&
            !disabled &&
            suggestions.length > 0 &&
            position &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={dropdownRef}
                style={{
                  position: 'fixed',
                  left: position.left,
                  top: position.top,
                  bottom: position.bottom,
                  width: position.width,
                  maxHeight: position.maxHeight,
                  zIndex: 120,
                }}
                className='ui-overlay-in overflow-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-1 text-[var(--overlay-foreground)] shadow-[var(--overlay-shadow)]'
              >
                {suggestions.map((option) => (
                  <button
                    key={option.value}
                    type='button'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange?.([...value, option.value]);
                      setText('');
                      inputRef.current?.focus();
                    }}
                    className='flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[var(--default)]'
                  >
                    {option.label}
                  </button>
                ))}
              </div>,
              document.body,
            )}
        </div>
      )}
    </FieldShell>
  );
}

export function Switch(props: AnyProps) {
  const { label, description, checked, onChange, disabled, className, style, ...raw } = props;
  const [rest, styleProps] = splitProps(raw);
  return (
    <label
      className={cx('flex cursor-pointer items-start gap-3', disabled && 'cursor-not-allowed opacity-50', className)}
      style={style}
    >
      <span className='relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center'>
        <input
          {...rest}
          type='checkbox'
          className='peer sr-only'
          checked={Boolean(checked)}
          disabled={disabled}
          onChange={onChange}
        />
        <span className='h-5 w-9 rounded-full bg-[var(--border)] transition peer-checked:bg-[var(--accent)]' />
        <span className='absolute left-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4' />
      </span>
      {(label || description) && (
        <span className='flex min-w-0 flex-col gap-0.5'>
          {label && <span className='text-sm font-medium'>{label}</span>}
          {description && <span className='text-xs text-[var(--muted)]'>{description}</span>}
        </span>
      )}
      <span style={styleProps} />
    </label>
  );
}

export function SegmentedControl(props: AnyProps) {
  const { data = [], value, onChange, className, style, ...raw } = props;
  const [rest, styleProps] = splitProps(raw);
  return (
    <div
      {...rest}
      className={cx('flex flex-wrap gap-1 rounded-xl bg-[var(--default)] p-1', className)}
      style={{ ...style, ...styleProps }}
    >
      {data.map((item: any) => {
        const itemValue = typeof item === 'string' ? item : item.value;
        const label = typeof item === 'string' ? item : item.label;
        const active = itemValue === value;
        return (
          <button
            key={itemValue}
            type='button'
            onClick={() => onChange?.(itemValue)}
            className={cx(
              'flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition',
              active
                ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--foreground)]',
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function FileButton(props: AnyProps) {
  const { children, onChange, multiple, accept, ...raw } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [rest, style] = splitProps(raw);
  return (
    <>
      <input
        ref={inputRef}
        type='file'
        className='hidden'
        multiple={multiple}
        accept={accept}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          onChange?.(multiple ? files : (files[0] ?? null));
          event.currentTarget.value = '';
        }}
      />
      {typeof children === 'function'
        ? children({ onClick: () => inputRef.current?.click(), ...rest, style })
        : children}
    </>
  );
}

export function Accordion(props: AnyProps) {
  const { children, multiple, defaultValue, value, onChange, className, ...raw } = props;
  const [state, setState] = useState<string[]>(controlledValue(value, defaultValue));
  const current = value !== undefined ? (Array.isArray(value) ? value : value ? [value] : []) : state;
  const toggle = (itemValue: string) => {
    const has = current.includes(itemValue);
    const next = multiple
      ? has
        ? current.filter((v) => v !== itemValue)
        : [...current, itemValue]
      : has
        ? []
        : [itemValue];
    if (value === undefined) setState(next);
    onChange?.(multiple ? next : (next[0] ?? null));
  };
  const [rest, style] = splitProps(raw);
  return (
    <AccordionCtx.Provider value={{ open: current, toggle }}>
      <div {...rest} className={cx('flex flex-col gap-2', className)} style={style}>
        {children}
      </div>
    </AccordionCtx.Provider>
  );
  function controlledValue(v: any, def: any) {
    const val = v !== undefined ? v : def;
    if (Array.isArray(val)) return val;
    return val ? [val] : [];
  }
}
const AccordionCtx = createContext<{ open: string[]; toggle: (value: string) => void }>({ open: [], toggle: () => {} });
Accordion.Item = (props: AnyProps) => {
  const { children, value, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <div
      {...rest}
      className={cx('rounded-xl border border-[var(--border)] bg-[var(--surface)]', className)}
      style={style}
    >
      <AccordionItemCtx.Provider value={String(value)}>{children}</AccordionItemCtx.Provider>
    </div>
  );
};
const AccordionItemCtx = createContext<string>('');
Accordion.Control = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const ctx = useContext(AccordionCtx);
  const item = useContext(AccordionItemCtx);
  const opened = ctx.open.includes(item);
  const [rest, style] = splitProps(raw);
  return (
    <button
      {...rest}
      type='button'
      onClick={() => ctx.toggle(item)}
      aria-expanded={opened}
      className={cx('flex w-full items-center justify-between gap-3 px-4 py-3 text-left', className)}
      style={style}
    >
      <span className='min-w-0 flex-1'>{children}</span>
      <ChevronDown
        size={18}
        className={cx('shrink-0 text-[var(--muted)] transition-transform', opened && 'rotate-180')}
      />
    </button>
  );
};
Accordion.Panel = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const ctx = useContext(AccordionCtx);
  const item = useContext(AccordionItemCtx);
  const [rest, style] = splitProps(raw);
  if (!ctx.open.includes(item)) return null;
  return (
    <div {...rest} className={cx('border-t border-[var(--border)] px-4 py-3', className)} style={style}>
      {children}
    </div>
  );
};

export function NavLink(props: AnyProps) {
  const { component, label, leftSection, rightSection, description, active, className, onClick, ...raw } = props;
  const Comp: any = component ?? 'a';
  const [rest, style] = splitProps(raw);
  return (
    <Comp
      {...rest}
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition',
        active
          ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-soft-foreground)]'
          : 'hover:bg-[var(--default)]',
        className,
      )}
      style={style}
    >
      {leftSection && <span className='flex shrink-0 items-center'>{leftSection}</span>}
      <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <span className='truncate'>{label}</span>
        {description && <span className='truncate text-xs text-[var(--muted)]'>{description}</span>}
      </span>
      {rightSection && <span className='flex shrink-0 items-center'>{rightSection}</span>}
    </Comp>
  );
}

// --- AppShell ---
const ShellCtx = createContext<AnyProps>({});
export function AppShell(props: AnyProps) {
  const { children, header, navbar, padding, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <ShellCtx.Provider value={{ header, navbar, padding }}>
      <div
        {...rest}
        className={cx('min-h-screen bg-[var(--background)] text-[var(--foreground)]', className)}
        style={{ ...style, ['--sw-sidebar-width' as any]: `${navbar?.width ?? 250}px` }}
      >
        {children}
      </div>
    </ShellCtx.Provider>
  );
}
AppShell.Header = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <header
      {...rest}
      className={cx(
        'fixed inset-x-0 top-0 z-50 flex h-[60px] items-center border-b border-[var(--border)] bg-[var(--surface)]',
        className,
      )}
      style={style}
    >
      <div className='w-full'>{children}</div>
    </header>
  );
};
AppShell.Navbar = (props: AnyProps) => {
  const { children, className, onClose, ...raw } = props;
  const ctx = useContext(ShellCtx);
  const [rest, style] = splitProps(raw);
  const collapsed = Boolean(ctx.navbar?.collapsed?.mobile);
  const width = ctx.navbar?.width ?? 250;

  useEffect(() => {
    if (collapsed || typeof window === 'undefined') return;
    if (!window.matchMedia('(max-width: 639px)').matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [collapsed, onClose]);

  return (
    <>
      <aside
        {...rest}
        className={cx(
          'fixed bottom-0 left-0 top-[60px] z-40 hidden overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] p-3 sm:block',
          className,
        )}
        style={{ ...style, width }}
      >
        {children}
      </aside>
      {!collapsed && (
        <div className='fixed inset-0 z-[70] sm:hidden'>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the mobile menu */}
          <div className='ui-overlay-in absolute inset-0 bg-black/50 backdrop-blur-[2px]' onClick={onClose} />
          <aside className='ui-drawer-in absolute inset-y-0 left-0 flex w-[min(85vw,300px)] flex-col bg-[var(--surface)] shadow-2xl'>
            <div className='flex h-[60px] shrink-0 items-center justify-between border-b border-[var(--border)] pl-4 pr-3'>
              <span className='text-lg font-semibold tracking-tight'>StassieWine</span>
              <button
                type='button'
                onClick={onClose}
                aria-label='Close'
                className='flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--default)] hover:text-[var(--foreground)]'
              >
                <X size={20} />
              </button>
            </div>
            <div className='min-h-0 flex-1 overflow-y-auto p-3'>{children}</div>
          </aside>
        </div>
      )}
    </>
  );
};
AppShell.Main = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <main
      {...rest}
      className={cx('ui-shell-main min-h-screen bg-[var(--background)] pt-[60px]', className)}
      style={style}
    >
      <div className='mx-auto w-full max-w-[1400px] p-4'>{children}</div>
    </main>
  );
};

export type SelectProps = AnyProps;
export type NativeSelectProps = AnyProps;
export type NumberInputProps = AnyProps;
