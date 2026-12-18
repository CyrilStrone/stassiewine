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

export function HistoryFeed({ events }: { events: HistoryEvent[] }) {
  const { t, locale } = useI18n();
  if (events.length === 0) {
    return <Text c='dimmed'>{t('history.empty')}</Text>;
  }
  return (
    <Timeline active={events.length} bulletSize={28} lineWidth={2}>
      {events.map((event) => {
        const meta = EVENT_META[event.type] ?? { color: 'gray', icon: RotateCcw };
        const Icon = meta.icon;
        return (
          <Timeline.Item
            key={event.id}
            bullet={<Icon size={15} />}
            color={meta.color}
            title={t(`event.${event.type}` as MessageKey)}
          >
            <Stack gap={4}>
              <Group gap='xs' wrap='wrap'>
                <Text fw={600}>{event.wineName}</Text>
                {event.vintageYear != null && <Badge variant='light'>{event.vintageYear}</Badge>}
                {event.shelfName && (
                  <Badge variant='outline' leftSection={<Archive size={12} />}>
                    {event.shelfName}
                  </Badge>
                )}
                {event.cellLabel && <Badge variant='outline'>{event.cellLabel}</Badge>}
              </Group>
              {event.note && (
                <Text size='sm' c='dimmed'>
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
