import { Badge, Group, Stack, Text, Timeline } from '@mantine/core';
import type { HistoryEventType } from '@stassiewine/contracts';
import { formatDateTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { HistoryEvent } from '../lib/types';
import { Archive, CircleDot, GlassWater, Grape, Move, RotateCcw, Trash2, Undo2, Wine } from './ui/icon';

const EVENT_META: Record<HistoryEventType, { color: string; icon: typeof Wine }> = {
  wine_added: { color: 'teal', icon: Grape },
  wine_deleted: { color: 'red', icon: Trash2 },
  vintage_deleted: { color: 'red', icon: Trash2 },
  bottle_added: { color: 'teal', icon: Wine },
  bottle_opened: { color: 'orange', icon: CircleDot },
  bottle_consumed: { color: 'grape', icon: GlassWater },
  bottle_deleted: { color: 'red', icon: Trash2 },
  bottle_open_cancelled: { color: 'blue', icon: Undo2 },
  bottle_moved: { color: 'cyan', icon: Move },
};

interface HistoryFeedProps {
  events: HistoryEvent[];
  compact?: boolean;
}

export function HistoryFeed({ events, compact = false }: HistoryFeedProps) {
  const { t, locale } = useI18n();
  if (events.length === 0) {
    return (
      <Text c='dimmed' size='sm'>
        {t('history.empty')}
      </Text>
    );
  }
  return (
    <Timeline active={events.length} bulletSize={26} lineWidth={2}>
      {events.map((event) => {
        const meta = EVENT_META[event.type] ?? { color: 'gray', icon: RotateCcw };
        const Icon = meta.icon;
        const location = [event.shelfName, event.cellLabel].filter(Boolean).join(' · ');
        return (
          <Timeline.Item key={event.id} bullet={<Icon size={14} />} color={meta.color}>
            <Stack gap={4}>
              <Group gap={6} wrap='wrap' align='center'>
                <Text fw={600} size='sm' style={{ overflowWrap: 'anywhere' }}>
                  {event.wineName}
                </Text>
                {event.vintageYear != null && (
                  <Badge size='xs' variant='light'>
                    {event.vintageYear}
                  </Badge>
                )}
              </Group>
              <Group gap={6} wrap='wrap' align='center'>
                <Badge size='xs' variant='light' color={meta.color} tt='none'>
                  {t(`event.${event.type}` as MessageKey)}
                </Badge>
                {!compact && location && (
                  <Text size='xs' c='dimmed' style={{ overflowWrap: 'anywhere' }}>
                    {location}
                  </Text>
                )}
              </Group>
              {event.note && (
                <Text size='sm' c={compact ? 'dimmed' : undefined} lineClamp={compact ? 2 : undefined}>
                  {event.note}
                </Text>
              )}
              <Text size='xs' c='dimmed'>
                {formatDateTime(event.createdAt, locale)}
              </Text>
            </Stack>
          </Timeline.Item>
        );
      })}
    </Timeline>
  );
}
