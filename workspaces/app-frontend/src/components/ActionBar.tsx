import { Group, SimpleGrid, Stack } from '@mantine/core';
import { cloneElement, type ReactElement } from 'react';

export interface ActionItem {
  key: string;
  node: ReactElement<any>;
  primary?: boolean;
}

/**
 * Мобильный-first набор действий страницы: на телефоне основная кнопка занимает всю ширину,
 * вторичные делят строку пополам; на десктопе — обычная строка кнопок справа.
 */
export function ActionBar({ items }: { items: ActionItem[] }) {
  const primary = items.find((item) => item.primary);
  const rest = items.filter((item) => !item.primary);

  if (items.length === 0) return null;

  return (
    <>
      <Stack gap='xs' hiddenFrom='sm' w='100%'>
        {primary && cloneElement(primary.node, { fullWidth: true })}
        {rest.length === 1
          ? cloneElement(rest[0].node, { fullWidth: true })
          : rest.length > 1 && (
              <SimpleGrid cols={2} spacing='xs'>
                {rest.map((item, index) => {
                  const isOddLast = rest.length % 2 === 1 && index === rest.length - 1;
                  return cloneElement(item.node, {
                    key: item.key,
                    fullWidth: true,
                    ...(isOddLast ? { style: { ...(item.node.props.style ?? {}), gridColumn: '1 / -1' } } : {}),
                  });
                })}
              </SimpleGrid>
            )}
      </Stack>
      <Group gap='xs' visibleFrom='sm' wrap='wrap' justify='flex-end'>
        {items.map((item) => cloneElement(item.node, { key: item.key }))}
      </Group>
    </>
  );
}
