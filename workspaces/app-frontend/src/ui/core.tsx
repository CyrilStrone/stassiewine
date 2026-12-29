import {
  Accordion as HeroAccordion,
  Alert as HeroAlert,
  Button as HeroButton,
  Card as HeroCard,
  Chip as HeroChip,
  Description as HeroDescription,
  Input as HeroInput,
  Label as HeroLabel,
  ListBox as HeroListBox,
  Modal as HeroModal,
  ProgressBar as HeroProgressBar,
  Select as HeroSelect,
  Sheet as HeroSheet,
  Spinner as HeroSpinner,
  Switch as HeroSwitch,
  Tag as HeroTag,
  TagGroup as HeroTagGroup,
  TextArea as HeroTextArea,
  Tooltip as HeroTooltip,
  cn as heroCn,
} from '@heroui/react';
import { buttonVariants } from '@heroui/styles';
import { Link, useNavigate } from '@tanstack/react-router';
import { type CSSProperties, createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, EyeOff, X } from '../components/ui/icon';
import { useMediaQuery } from './hooks';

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

function componentRender(component: any) {
  if (!component) return undefined;
  return (domProps: any) => {
    const { ref, ...rest } = domProps;
    const Comp = component;
    return <Comp {...rest} ref={ref} />;
  };
}

export function Card(props: AnyProps) {
  const { className, children, component, padding, ...raw } = props;
  const [rest, style] = splitProps(raw);
  if (padding !== undefined) (style as AnyProps).padding = sp(padding);
  const render = componentRender(component);
  return (
    <HeroCard
      {...(rest as any)}
      render={render}
      variant='default'
      className={cx('shadow-none', visibilityClass(props), className)}
      style={{ ...style, boxShadow: 'none' }}
    >
      {children}
    </HeroCard>
  );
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

function mapChipColor(color: any) {
  if (color === 'teal' || color === 'green' || color === 'success') return 'success';
  if (color === 'orange' || color === 'yellow' || color === 'warning') return 'warning';
  if (color === 'red' || color === 'pink' || color === 'danger') return 'danger';
  if (color === 'gray' || color === 'default') return 'default';
  return 'accent';
}

export function Badge(props: AnyProps) {
  const {
    className,
    children,
    variant = 'light',
    color = 'accent',
    size = 'sm',
    tt,
    radius,
    px,
    style,
    ...raw
  } = props;
  const [rest, styleProps] = splitProps(raw);
  const isWhite = variant === 'white';
  const chipVariant =
    variant === 'outline' ? 'secondary' : variant === 'filled' ? 'primary' : isWhite ? 'tertiary' : 'soft';
  const chipSize = size === 'xs' ? 'sm' : size === 'md' || size === 'lg' ? 'lg' : 'md';
  return (
    <HeroChip
      {...rest}
      color={mapChipColor(color) as any}
      variant={chipVariant as any}
      size={chipSize as any}
      className={heroCn(
        'max-w-full whitespace-normal break-words leading-tight',
        tt === 'none' && 'normal-case',
        className,
      )}
      style={{
        ...style,
        ...styleProps,
        ...(tt === 'none' ? { textTransform: 'none' } : {}),
        ...(isWhite ? { backgroundColor: 'color-mix(in oklab, white 24%, transparent)', color: '#fff' } : {}),
      }}
    >
      <HeroChip.Label>{children}</HeroChip.Label>
    </HeroChip>
  );
}

function mapAlertStatus(color: any) {
  if (color === 'red' || color === 'pink') return 'danger';
  if (color === 'orange' || color === 'yellow') return 'warning';
  if (color === 'teal' || color === 'green') return 'success';
  if (color === 'blue' || color === 'accent' || color === 'primary' || color === 'cyan' || color === 'grape') {
    return 'accent';
  }
  return 'default';
}

export function Alert(props: AnyProps) {
  const { className, children, color = 'accent', title, p, style, ...raw } = props;
  const [rest, styleProps] = splitProps({ ...raw, p });
  return (
    <HeroAlert
      {...rest}
      status={mapAlertStatus(color) as any}
      className={heroCn(p === 'xs' && 'p-3 text-xs', className)}
      style={{ ...style, ...styleProps }}
    >
      <HeroAlert.Indicator />
      <HeroAlert.Content>
        {title && <HeroAlert.Title>{title}</HeroAlert.Title>}
        {children && <div className={title ? 'mt-1 text-sm' : 'text-sm'}>{children}</div>}
      </HeroAlert.Content>
    </HeroAlert>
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
  const navigate = useNavigate();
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
    onClick,
    ...raw
  } = props;
  const [rest, style] = splitProps(raw);
  const heroVariant = mapHeroVariant(variant, color);
  const heroSize = size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm';
  const customClasses = cx(size === 'xs' && '!h-8 !px-2.5 !text-xs', className);
  const content = (
    <>
      {loading && (
        <span className='mr-1 inline-flex'>
          <HeroSpinner size='sm' color='current' />
        </span>
      )}
      {leftSection}
      {children}
      {rightSection}
    </>
  );

  if (component === Link) {
    const { to, params, search, preload, ...linkRest } = rest;
    return (
      <HeroButton
        {...linkRest}
        variant={heroVariant as any}
        size={heroSize as any}
        fullWidth={Boolean(fullWidth)}
        isDisabled={Boolean(disabled || loading)}
        className={customClasses}
        style={style}
        onPress={(event) => {
          if (to) void navigate({ to, params, search } as any);
          onClick?.(event);
        }}
      >
        {content}
      </HeroButton>
    );
  }

  if (component) {
    const Comp: any = component;
    const { to, params, search, href, target, rel, ...compRest } = rest;
    const extra = component === 'a' ? { href, target, rel } : { to, params, search };
    const classes = heroCn(
      buttonVariants({ variant: heroVariant as any, size: heroSize as any, fullWidth: Boolean(fullWidth) }),
      customClasses,
    );
    return (
      <Comp {...compRest} {...extra} className={classes} style={style}>
        {content}
      </Comp>
    );
  }

  return (
    <HeroButton
      {...rest}
      type={type}
      variant={heroVariant as any}
      size={heroSize as any}
      fullWidth={Boolean(fullWidth)}
      isDisabled={Boolean(disabled || loading)}
      className={customClasses}
      style={style}
      onPress={(event) => onClick?.(event)}
    >
      {content}
    </HeroButton>
  );
}

export function ActionIcon(props: AnyProps) {
  const navigate = useNavigate();
  const {
    className,
    children,
    variant = 'subtle',
    color,
    size = 'md',
    loading,
    disabled,
    component,
    onClick,
    ...raw
  } = props;
  const [rest, style] = splitProps(raw);
  const heroVariant = mapHeroVariant(variant, color);
  const dim = size === 'xs' ? 'h-8 w-8' : size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-11 w-11' : 'h-10 w-10';
  const classes = cx(dim, 'inline-flex shrink-0 items-center justify-center rounded-full p-0', className);
  const content = loading ? <HeroSpinner size='sm' color='current' /> : children;

  if (component === Link) {
    const { to, params, search, preload, ...linkRest } = rest;
    return (
      <HeroButton
        {...linkRest}
        isIconOnly
        variant={heroVariant as any}
        size='sm'
        isDisabled={Boolean(disabled || loading)}
        className={classes}
        style={style}
        onPress={(event) => {
          if (to) void navigate({ to, params, search } as any);
          onClick?.(event);
        }}
      >
        {content}
      </HeroButton>
    );
  }

  if (component) {
    const Comp: any = component;
    const { to, params, search, href, target, rel, ...compRest } = rest;
    const extra = component === 'a' ? { href, target, rel } : { to, params, search };
    const legacyClasses = heroCn(
      buttonVariants({ variant: heroVariant as any, isIconOnly: true, size: 'sm' as any }),
      classes,
    );
    return (
      <Comp {...compRest} {...extra} className={legacyClasses} style={style}>
        {content}
      </Comp>
    );
  }

  return (
    <HeroButton
      {...rest}
      type={rest.type ?? 'button'}
      isIconOnly
      variant={heroVariant as any}
      size='sm'
      isDisabled={Boolean(disabled || loading)}
      className={classes}
      style={style}
      onPress={(event) => onClick?.(event)}
    >
      {content}
    </HeroButton>
  );
}

export function Loader(props: AnyProps) {
  const { size = 'md', className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  const heroSize = size === 'xs' || size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : size === 'xl' ? 'xl' : 'md';
  return (
    <HeroSpinner
      {...rest}
      role={rest.role ?? 'status'}
      size={heroSize as any}
      color={rest.color ?? 'accent'}
      className={className}
      style={style}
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
  const { value = 0, color, className, 'aria-label': ariaLabel, ...raw } = props;
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <HeroProgressBar {...raw} aria-label={ariaLabel ?? 'Progress'} value={pct} className={cx('w-full', className)}>
      <HeroProgressBar.Track>
        <HeroProgressBar.Fill className={color === 'red' ? 'bg-[var(--danger)]' : undefined} />
      </HeroProgressBar.Track>
    </HeroProgressBar>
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

export function Tooltip(props: AnyProps) {
  const { children, label, withArrow, ...raw } = props;
  if (!label) return children;
  return (
    <HeroTooltip delay={0} {...raw}>
      {children}
      <HeroTooltip.Content showArrow={Boolean(withArrow)}>
        {typeof label === 'string' || typeof label === 'number' ? <p>{label}</p> : label}
      </HeroTooltip.Content>
    </HeroTooltip>
  );
}

// --- Modal ---
export function Modal(props: AnyProps) {
  const { opened, onClose, title, children, size, fullScreen, closeOnClickOutside = true, centered, ...raw } = props;
  const isMobile = useMediaQuery('(max-width: 639px)');
  const [, style] = splitProps(raw);
  if (!opened) return null;
  const widthClass = fullScreen
    ? 'sm:!max-w-[100vw]'
    : size === 'xl'
      ? 'sm:!max-w-[1120px]'
      : size === 'lg'
        ? 'sm:!max-w-[880px]'
        : size === 'sm'
          ? 'sm:!max-w-[420px]'
          : 'sm:!max-w-[560px]';
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose?.();
  };

  if (isMobile) {
    return (
      <HeroSheet isOpen={opened} onOpenChange={handleOpenChange} placement='bottom' isDismissable={closeOnClickOutside}>
        <HeroSheet.Backdrop variant='blur' className='!z-[100]'>
          <HeroSheet.Content className='mx-auto w-full'>
            <HeroSheet.Dialog className={cx(fullScreen && 'h-[100dvh] max-h-none rounded-none')}>
              <HeroSheet.CloseTrigger />
              {!fullScreen && <HeroSheet.Handle />}
              {title !== undefined && (
                <HeroSheet.Header className='pr-12'>
                  <HeroSheet.Heading>{title}</HeroSheet.Heading>
                </HeroSheet.Header>
              )}
              <HeroSheet.Body className='px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2'>
                {children}
              </HeroSheet.Body>
            </HeroSheet.Dialog>
          </HeroSheet.Content>
        </HeroSheet.Backdrop>
      </HeroSheet>
    );
  }

  return (
    <HeroModal isOpen={opened} onOpenChange={handleOpenChange}>
      <HeroModal.Backdrop variant='blur' isDismissable={closeOnClickOutside} className='!z-[100]'>
        <HeroModal.Container placement={centered ? 'center' : 'auto'} className='!p-3 sm:!w-full sm:!p-4'>
          <HeroModal.Dialog
            className={cx(
              'max-h-[92vh] overflow-hidden',
              widthClass,
              fullScreen && 'h-[100vh] max-h-none rounded-none',
            )}
            style={style}
          >
            <HeroModal.CloseTrigger />
            {title !== undefined && (
              <HeroModal.Header className='pr-10'>
                <HeroModal.Heading>{title}</HeroModal.Heading>
              </HeroModal.Header>
            )}
            <HeroModal.Body className='min-h-0 flex-1 overflow-auto'>{children}</HeroModal.Body>
          </HeroModal.Dialog>
        </HeroModal.Container>
      </HeroModal.Backdrop>
    </HeroModal>
  );
}

// --- Form fields ---
function FieldShell(props: AnyProps) {
  const { label, description, error, required, withAsterisk, children, className, style, id, ...raw } = props;
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div {...raw} className={cx('flex w-full min-w-0 flex-col gap-1.5', className)} style={style}>
      {label !== undefined && (
        <HeroLabel htmlFor={inputId} isRequired={Boolean(required || withAsterisk)}>
          {label}
        </HeroLabel>
      )}
      {children({ id: inputId })}
      {description && <HeroDescription>{description}</HeroDescription>}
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
            <span className='pointer-events-none absolute left-3 z-10 flex text-[var(--muted)]'>{leftSection}</span>
          )}
          <HeroInput
            {...rest}
            fullWidth
            id={inputId}
            aria-invalid={error ? true : undefined}
            className={heroCn('text-base', leftSection && 'pl-9', rightSection && 'pr-9')}
            style={inputStyle}
          />
          {rightSection && <span className='absolute right-3 z-10 flex text-[var(--muted)]'>{rightSection}</span>}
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
        <HeroTextArea
          {...rest}
          fullWidth
          id={inputId}
          aria-invalid={error ? true : undefined}
          rows={minRows ?? 3}
          className={heroCn('min-h-20 resize-y text-base', rest.disabled && 'opacity-50')}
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
        <HeroInput
          {...rest}
          fullWidth
          id={inputId}
          aria-invalid={error ? true : undefined}
          type='text'
          inputMode={allowDecimal === false || decimalScale === 0 ? 'numeric' : 'decimal'}
          value={value ?? ''}
          onChange={(event) => onChange?.(event.currentTarget.value)}
          className='text-base'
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

function useInlineSuggestionsDismiss(
  open: boolean,
  onDismiss: () => void,
  containerRef: { current: HTMLDivElement | null },
) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && containerRef.current?.contains(target)) return;
      onDismiss();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onDismiss, containerRef]);
}

export function Select(props: AnyProps) {
  const { searchable, ...rest } = props;
  if (searchable) return <SelectSearchable {...rest} />;
  return <HeroSelectField {...rest} />;
}

function HeroSelectField(props: AnyProps) {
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
    nothingFoundMessage,
    allowDeselect,
    disabled,
    leftSection,
    renderOption,
    className,
    style,
    id,
    'aria-label': ariaLabel,
    ...raw
  } = props;
  const [rest, styleProps] = splitProps(raw);
  const options = normalizeOptions(data);
  const disabledKeys = options.filter((option) => option.disabled).map((option) => option.value);
  return (
    <div className={cx('flex w-full min-w-0 flex-col gap-1.5', className)} style={{ ...style, ...styleProps }}>
      <HeroSelect
        {...rest}
        aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
        value={value ?? null}
        onChange={(next) => onChange?.(next == null ? null : String(next))}
        onClear={clearable ? () => onChange?.(null) : undefined}
        placeholder={placeholder ?? ''}
        isDisabled={Boolean(disabled)}
        isRequired={Boolean(required || withAsterisk)}
        isInvalid={Boolean(error)}
        fullWidth
        className='w-full'
        disabledKeys={disabledKeys}
      >
        {label !== undefined && <HeroLabel isRequired={Boolean(required || withAsterisk)}>{label}</HeroLabel>}
        <HeroSelect.Trigger aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}>
          {leftSection && <span className='me-2 flex shrink-0 items-center'>{leftSection}</span>}
          <HeroSelect.Value>
            {({ isPlaceholder, selectedText }: any) =>
              isPlaceholder
                ? (placeholder ?? '')
                : (options.find((option) => option.value === value)?.label ?? selectedText)
            }
          </HeroSelect.Value>
          {clearable && <HeroSelect.ClearButton />}
          <HeroSelect.Indicator />
        </HeroSelect.Trigger>
        {description && <HeroDescription>{description}</HeroDescription>}
        {error && <div className='text-xs text-[var(--danger)]'>{error}</div>}
        <HeroSelect.Popover placement='bottom start'>
          <HeroListBox>
            {options.length === 0 && (
              <HeroListBox.Item id='__empty' textValue={nothingFoundMessage ?? '—'} isDisabled>
                {nothingFoundMessage ?? '—'}
              </HeroListBox.Item>
            )}
            {options.map((option) => {
              const checked = option.value === value;
              const content = renderOption ? renderOption({ option, checked }) : option.label;
              return (
                <HeroListBox.Item
                  key={option.value}
                  id={option.value}
                  textValue={option.label}
                  isDisabled={option.disabled}
                >
                  {content}
                  {!renderOption && <HeroListBox.ItemIndicator />}
                </HeroListBox.Item>
              );
            })}
          </HeroListBox>
        </HeroSelect.Popover>
      </HeroSelect>
    </div>
  );
}

function SelectSearchable(props: AnyProps) {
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
    nothingFoundMessage,
    allowDeselect,
    disabled,
    leftSection,
    comboboxProps,
    renderOption,
    className,
    style,
    id,
    'aria-label': ariaLabel,
    ...raw
  } = props;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [rest, styleProps] = splitProps(raw);
  const options = normalizeOptions(data);
  void allowDeselect;
  void leftSection;
  void comboboxProps;
  const isDisabled = Boolean(disabled);
  const hasValue = value != null && value !== '';
  const selectedOption = hasValue ? options.find((option) => String(option.value) === String(value)) : undefined;
  const selectedLabel = selectedOption?.label ?? '';
  const displayValue = open && query !== null ? query : selectedLabel;
  const filterText = query === null ? '' : query.trim().toLowerCase();
  const filteredOptions = !filterText
    ? options
    : options.filter(
        (option) =>
          option.label.toLowerCase().includes(filterText) || String(option.value).toLowerCase().includes(filterText),
      );
  const closePanel = useCallback(() => {
    setOpen(false);
    setQuery(null);
  }, []);
  useInlineSuggestionsDismiss(open, closePanel, containerRef);
  const openPanel = () => {
    if (isDisabled) return;
    setOpen(true);
    setQuery(null);
  };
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
        <div ref={containerRef} className='flex w-full min-w-0 flex-col' style={styleProps}>
          <div className='relative flex w-full min-w-0 items-center'>
            <HeroInput
              {...rest}
              ref={inputRef}
              id={inputId}
              fullWidth
              value={displayValue}
              onChange={(event) => {
                const next = event.currentTarget.value;
                if (!open) setOpen(true);
                if (query === null && selectedLabel && next.startsWith(selectedLabel)) {
                  setQuery(next.slice(selectedLabel.length));
                } else {
                  setQuery(next);
                }
              }}
              placeholder={placeholder ?? ''}
              className='text-base'
              style={{ paddingInlineEnd: hasValue && clearable ? '3.5rem' : '2rem' }}
              disabled={isDisabled}
              aria-label={ariaLabel}
              aria-invalid={error ? true : undefined}
              onFocus={() => {
                if (!open) openPanel();
              }}
              onClick={() => {
                if (!open) openPanel();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                  event.stopPropagation();
                  closePanel();
                } else if (event.key === 'ArrowDown' && !isDisabled && !open) {
                  event.preventDefault();
                  openPanel();
                }
              }}
              onBlur={closePanel}
            />
            {clearable && hasValue && (
              <button
                type='button'
                aria-label='Clear'
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange?.(null);
                  closePanel();
                }}
                className='absolute end-8 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--default)]'
              >
                <X size={16} />
              </button>
            )}
            <button
              type='button'
              aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
              aria-haspopup='listbox'
              aria-expanded={open}
              disabled={isDisabled}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (isDisabled) return;
                if (open) {
                  closePanel();
                } else {
                  inputRef.current?.focus();
                  openPanel();
                }
              }}
              className='absolute end-0 top-1/2 flex h-full -translate-y-1/2 items-center justify-center pe-3 ps-2 text-[var(--muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50'
            >
              <ChevronDown size={16} className={cn('transition-transform duration-150', open && 'rotate-180')} />
            </button>
          </div>
          {open && !isDisabled && (
            <div
              role='listbox'
              aria-label={typeof label === 'string' ? label : undefined}
              className='inline-suggestions'
            >
              {filteredOptions.length === 0 ? (
                <div className='inline-suggestions-empty'>{nothingFoundMessage ?? '—'}</div>
              ) : (
                filteredOptions.map((option) => {
                  const checked = String(option.value) === String(value ?? '');
                  const content = renderOption ? renderOption({ option, checked }) : option.label;
                  return (
                    <button
                      key={option.value}
                      type='button'
                      role='option'
                      aria-selected={checked}
                      tabIndex={-1}
                      disabled={option.disabled}
                      data-selected={checked ? 'true' : undefined}
                      className='inline-suggestion'
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onChange?.(String(option.value));
                        closePanel();
                      }}
                    >
                      <span className='min-w-0 flex-1 truncate'>{content}</span>
                      {checked && !renderOption && <Check size={16} className='shrink-0 text-[var(--accent)]' />}
                    </button>
                  );
                })
              )}
            </div>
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
    nothingFoundMessage,
    disabled,
    placeholder,
    className,
    style,
    id,
    ...raw
  } = props;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [rest, inputStyle] = splitProps(raw);
  const options = normalizeOptions(data);
  const isDisabled = Boolean(disabled);
  const text = value == null ? '' : String(value);
  const query = text.trim().toLowerCase();
  const filteredOptions = options.filter((option) => !query || option.label.toLowerCase().includes(query));
  const closePanel = useCallback(() => setOpen(false), []);
  useInlineSuggestionsDismiss(open, closePanel, containerRef);
  const openPanel = () => {
    if (!isDisabled) setOpen(true);
  };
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
        <div ref={containerRef} className='flex w-full min-w-0 flex-col' style={inputStyle}>
          <div className='relative flex w-full min-w-0 items-center'>
            <HeroInput
              {...rest}
              ref={inputRef}
              id={inputId}
              fullWidth
              value={text}
              onChange={(event) => {
                onChange?.(event.currentTarget.value);
                if (open === false) openPanel();
              }}
              placeholder={placeholder ?? ''}
              className='text-base'
              style={{ paddingInlineEnd: '2rem' }}
              disabled={isDisabled}
              aria-invalid={error ? true : undefined}
              onFocus={openPanel}
              onClick={openPanel}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                  event.stopPropagation();
                  closePanel();
                } else if (event.key === 'ArrowDown' && !isDisabled && !open) {
                  event.preventDefault();
                  openPanel();
                }
              }}
              onBlur={closePanel}
            />
            <button
              type='button'
              aria-label={typeof label === 'string' ? label : undefined}
              aria-haspopup='listbox'
              aria-expanded={open}
              disabled={isDisabled}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (isDisabled) return;
                if (open) {
                  closePanel();
                } else {
                  inputRef.current?.focus();
                  openPanel();
                }
              }}
              className='absolute end-0 top-1/2 flex h-full -translate-y-1/2 items-center justify-center pe-3 ps-2 text-[var(--muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50'
            >
              <ChevronDown size={16} className={cn('transition-transform duration-150', open && 'rotate-180')} />
            </button>
          </div>
          {open && !isDisabled && (
            <div
              role='listbox'
              aria-label={typeof label === 'string' ? label : undefined}
              className='inline-suggestions'
            >
              {filteredOptions.length === 0 ? (
                <div className='inline-suggestions-empty'>{nothingFoundMessage ?? '—'}</div>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option.value}
                    type='button'
                    role='option'
                    aria-selected={option.label === text}
                    tabIndex={-1}
                    disabled={option.disabled}
                    className='inline-suggestion'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange?.(String(option.value));
                      closePanel();
                    }}
                  >
                    <span className='min-w-0 flex-1 truncate'>{option.label}</span>
                  </button>
                ))
              )}
            </div>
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
    nothingFoundMessage,
    allSelectedMessage,
    className,
    style,
    id,
    ...raw
  } = props;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const options = normalizeOptions(data);
  const query = text.trim().toLowerCase();
  const full = Boolean(maxTags && value.length >= maxTags);
  const isDisabled = Boolean(disabled) || full;
  const hasOptions = options.length > 0;
  const canOpen = hasOptions && !isDisabled;
  const suggestions = options
    .filter(
      (option) => !value.includes(option.value) && (!query || option.label.toLowerCase().includes(query)) && !full,
    )
    .slice(0, 50);
  const allSelected = !query && options.length > 0 && options.every((option) => value.includes(option.value));
  const emptySuggestionsMessage = allSelected ? (allSelectedMessage ?? nothingFoundMessage) : nothingFoundMessage;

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
    if (next.length !== value.length) onChange?.(next);
    setText('');
  };
  const removeKeys = (keys: Set<unknown>) => {
    onChange?.(value.filter((item: string) => !keys.has(item)));
  };
  const closePanel = useCallback(() => setOpen(false), []);
  useInlineSuggestionsDismiss(open && canOpen, closePanel, containerRef);
  useEffect(() => {
    if (isDisabled && open) setOpen(false);
  }, [isDisabled, open]);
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
        <div className='flex w-full min-w-0 flex-col gap-2' style={styleProps}>
          {value.length > 0 && (
            <HeroTagGroup
              aria-label={typeof label === 'string' ? label : 'tags'}
              selectionMode='none'
              size='sm'
              variant='default'
              onRemove={removeKeys}
            >
              <HeroTagGroup.List>
                {value.map((item: string) => (
                  <HeroTag key={item} id={item} textValue={item}>
                    {item}
                    <HeroTag.RemoveButton />
                  </HeroTag>
                ))}
              </HeroTagGroup.List>
            </HeroTagGroup>
          )}
          <div ref={containerRef} className='flex w-full min-w-0 flex-col'>
            <div className='relative flex w-full min-w-0 items-center'>
              <HeroInput
                {...rest}
                ref={inputRef}
                id={inputId}
                fullWidth
                value={text}
                onChange={(event) => {
                  setText(event.currentTarget.value);
                  if (canOpen && !open) setOpen(true);
                }}
                placeholder={full ? undefined : (placeholder ?? '')}
                className='text-base'
                style={hasOptions && !full ? { paddingInlineEnd: '2rem' } : undefined}
                disabled={isDisabled}
                aria-invalid={error ? true : undefined}
                onFocus={() => {
                  if (canOpen) setOpen(true);
                }}
                onClick={() => {
                  if (canOpen) setOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault();
                    add(text);
                  } else if (event.key === 'Backspace' && !text && value.length > 0) {
                    onChange?.(value.slice(0, -1));
                  } else if (event.key === 'Escape' && open) {
                    event.stopPropagation();
                    setOpen(false);
                  } else if (event.key === 'ArrowDown' && canOpen && !open) {
                    event.preventDefault();
                    setOpen(true);
                  }
                }}
                onBlur={(event) => {
                  const next = event.relatedTarget as Node | null;
                  if (next && containerRef.current?.contains(next)) return;
                  add(text);
                  setOpen(false);
                }}
              />
              {hasOptions && (
                <button
                  type='button'
                  aria-label={typeof label === 'string' ? label : undefined}
                  aria-haspopup='listbox'
                  aria-expanded={open}
                  disabled={isDisabled}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (isDisabled) return;
                    const next = !open;
                    inputRef.current?.focus();
                    setOpen(next);
                  }}
                  className='absolute end-0 top-1/2 flex h-full -translate-y-1/2 items-center justify-center pe-3 ps-2 text-[var(--muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50'
                >
                  <ChevronDown size={16} className={cn('transition-transform duration-150', open && 'rotate-180')} />
                </button>
              )}
            </div>
            {open && canOpen && (
              <div
                role='listbox'
                aria-label={typeof label === 'string' ? label : undefined}
                className='inline-suggestions'
              >
                {suggestions.length === 0 ? (
                  <div className='inline-suggestions-empty'>{emptySuggestionsMessage ?? '—'}</div>
                ) : (
                  suggestions.map((option) => (
                    <button
                      key={option.value}
                      type='button'
                      role='option'
                      aria-selected={false}
                      tabIndex={-1}
                      disabled={option.disabled}
                      className='inline-suggestion'
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        add(option.value);
                        setOpen(false);
                      }}
                    >
                      <span className='min-w-0 flex-1 truncate'>{option.label}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </FieldShell>
  );
}

export function Switch(props: AnyProps) {
  const { label, description, checked, onChange, disabled, className, style, ...raw } = props;
  const [rest, styleProps] = splitProps(raw);
  return (
    <HeroSwitch
      {...rest}
      isSelected={Boolean(checked)}
      isDisabled={Boolean(disabled)}
      onChange={(selected) => onChange?.(selected)}
      className={className}
      style={{ ...style, ...styleProps }}
    >
      <HeroSwitch.Content>
        <HeroSwitch.Control>
          <HeroSwitch.Thumb />
        </HeroSwitch.Control>
        {label}
      </HeroSwitch.Content>
      {description && <HeroDescription>{description}</HeroDescription>}
    </HeroSwitch>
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
  const { children, multiple, defaultValue, value, onChange, variant, chevronPosition, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <HeroAccordion
      {...rest}
      allowsMultipleExpanded={Boolean(multiple)}
      defaultExpandedKeys={defaultValue}
      expandedKeys={value}
      onExpandedChange={onChange}
      variant={variant === 'separated' ? 'surface' : variant}
      className={className}
      style={style}
    >
      {children}
    </HeroAccordion>
  );
}
Accordion.Item = (props: AnyProps) => {
  const { children, value, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <HeroAccordion.Item {...rest} id={value} className={className} style={style}>
      {children}
    </HeroAccordion.Item>
  );
};
Accordion.Control = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <HeroAccordion.Heading>
      <HeroAccordion.Trigger {...rest} className={className} style={style}>
        {children}
        <HeroAccordion.Indicator />
      </HeroAccordion.Trigger>
    </HeroAccordion.Heading>
  );
};
Accordion.Panel = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <HeroAccordion.Panel {...rest} className={className} style={style}>
      <HeroAccordion.Body>{children}</HeroAccordion.Body>
    </HeroAccordion.Panel>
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
        'fixed inset-x-0 top-0 z-50 hidden h-[60px] items-center border-b border-[var(--border)] bg-[var(--surface)] sm:flex',
        className,
      )}
      style={style}
    >
      <div className='w-full'>{children}</div>
    </header>
  );
};
AppShell.Navbar = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const ctx = useContext(ShellCtx);
  const [rest, style] = splitProps(raw);
  const width = ctx.navbar?.width ?? 250;
  return (
    <aside
      {...rest}
      className={cx(
        'fixed bottom-0 left-0 top-0 z-40 hidden overflow-hidden border-r border-[var(--border)] bg-[var(--surface)] p-3 sm:block',
        className,
      )}
      style={{ ...style, width }}
    >
      {children}
    </aside>
  );
};
AppShell.Main = (props: AnyProps) => {
  const { children, className, ...raw } = props;
  const [rest, style] = splitProps(raw);
  return (
    <main {...rest} className={cx('ui-shell-main min-h-screen bg-[var(--background)]', className)} style={style}>
      <div className='mx-auto w-full max-w-[1400px] px-4 pb-4 pt-4 sm:pt-6'>{children}</div>
    </main>
  );
};

export type SelectProps = AnyProps;
export type NumberInputProps = AnyProps;
