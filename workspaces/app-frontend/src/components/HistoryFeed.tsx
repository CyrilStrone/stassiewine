import type { HistoryEventType } from '@stassiewine/contracts';
import { formatDateTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { HistoryEvent } from '../lib/types';
import { StateView } from './StateView';
import { CircleDot, GlassWater, Grape, History, Move, RotateCcw, Trash2, Undo2, Wine } from './ui/icon';

type Tone = 'success' | 'danger' | 'warning' | 'accent' | 'default';

const EVENT_META: Record<HistoryEventType, { tone: Tone; icon: typeof Wine }> = {
  wine_added: { tone: 'success', icon: Grape },
  wine_deleted: { tone: 'danger', icon: Trash2 },
  vintage_deleted: { tone: 'danger', icon: Trash2 },
  bottle_added: { tone: 'success', icon: Wine },
  bottle_opened: { tone: 'warning', icon: CircleDot },
  bottle_consumed: { tone: 'accent', icon: GlassWater },
  bottle_deleted: { tone: 'danger', icon: Trash2 },
  bottle_open_cancelled: { tone: 'accent', icon: Undo2 },
  bottle_moved: { tone: 'default', icon: Move },
};

const TONE_STYLES: Record<Tone, { bg: string; color: string }> = {
  success: { bg: 'var(--success-soft)', color: 'var(--success)' },
  danger: { bg: 'var(--danger-soft)', color: 'var(--danger)' },
  warning: { bg: 'var(--warning-soft)', color: 'var(--warning)' },
  accent: { bg: 'var(--accent-soft)', color: 'var(--accent)' },
  default: { bg: 'var(--default)', color: 'var(--muted)' },
};

function formatTime(iso: string, locale: 'ru' | 'en'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(iso: string, locale: 'ru' | 'en'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface HistoryFeedProps {
  events: HistoryEvent[];
  compact?: boolean;
}

interface EventRowProps {
  event: HistoryEvent;
  compact: boolean;
  showTimeOnly: boolean;
}

function EventRow({ event, compact, showTimeOnly }: EventRowProps) {
  const { t, locale } = useI18n();
  const meta = EVENT_META[event.type] ?? { tone: 'default' as Tone, icon: RotateCcw };
  const Icon = meta.icon;
  const tone = TONE_STYLES[meta.tone];
  const location = [event.shelfName, event.cellLabel].filter(Boolean).join(' · ');
  const time = showTimeOnly ? formatTime(event.createdAt, locale) : formatDateTime(event.createdAt, locale);

  return (
    <div className='flex items-start gap-3 py-3 first:pt-1 last:pb-1'>
      <span
        className='mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl'
        style={{ background: tone.bg, color: tone.color }}
      >
        <Icon size={17} />
      </span>
      <div className='min-w-0 flex-1'>
        <div className='flex items-start justify-between gap-x-3 gap-y-1'>
          <div className='flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5'>
            <span className='text-sm font-semibold text-[var(--foreground)] [overflow-wrap:anywhere]'>
              {event.wineName}
            </span>
            {event.vintageYear != null && <span className='text-xs text-[var(--muted)]'>{event.vintageYear}</span>}
          </div>
          <span className='hidden shrink-0 whitespace-nowrap text-xs text-[var(--muted)] sm:block'>{time}</span>
        </div>

        <div className='mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1'>
          <span
            className='inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none'
            style={{ background: tone.bg, color: tone.color }}
          >
            {t(`event.${event.type}` as MessageKey)}
          </span>
          {!compact && location && (
            <span className='text-xs text-[var(--muted)] [overflow-wrap:anywhere]'>{location}</span>
          )}
        </div>

        {event.note && (
          <p className='mt-1.5 text-sm leading-snug text-[var(--foreground)] [overflow-wrap:anywhere]'>{event.note}</p>
        )}

        <div className='mt-1 text-xs text-[var(--muted)] sm:hidden'>{time}</div>
      </div>
    </div>
  );
}

export function HistoryFeed({ events, compact = false }: HistoryFeedProps) {
  const { t, locale } = useI18n();
  if (events.length === 0) {
    return <StateView contained={false} compact icon={<History size={22} />} title={t('history.empty')} />;
  }

  if (compact) {
    return (
      <div className='divide-y divide-[var(--border)]'>
        {events.map((event) => (
          <EventRow key={event.id} event={event} compact showTimeOnly={false} />
        ))}
      </div>
    );
  }

  const groups: Array<{ key: string; label: string; events: HistoryEvent[] }> = [];
  for (const event of events) {
    const key = dayKey(event.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.events.push(event);
    } else {
      groups.push({ key, label: dayLabel(event.createdAt, locale), events: [event] });
    }
  }

  return (
    <div className='flex flex-col gap-5'>
      {groups.map((group) => (
        <section key={group.key}>
          <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]'>{group.label}</h3>
          <div className='divide-y divide-[var(--border)]'>
            {group.events.map((event) => (
              <EventRow key={event.id} event={event} compact={false} showTimeOnly />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
