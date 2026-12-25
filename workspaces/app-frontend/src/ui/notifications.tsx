import { useEffect, useState } from 'react';

interface ToastItem {
  id: number;
  title?: string;
  message?: string;
  color?: string;
}

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const notifications = {
  show(input: { title?: string; message?: string; color?: string }) {
    const id = nextId++;
    items = [...items, { id, ...input }];
    emit();
    window.setTimeout(() => {
      items = items.filter((item) => item.id !== id);
      emit();
    }, 4500);
  },
};

export function Notifications(_props: Record<string, any>) {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    const listener = () => setList([...items]);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return (
    <div className='pointer-events-none fixed right-3 top-3 z-[200] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2'>
      {list.map((item) => (
        <div
          key={item.id}
          className='pointer-events-auto rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-3 text-sm shadow-[var(--overlay-shadow)]'
          style={{
            borderLeft: `4px solid ${item.color === 'red' ? 'var(--danger)' : item.color === 'teal' ? 'var(--success)' : 'var(--accent)'}`,
          }}
        >
          {item.title && (
            <div className='font-semibold' style={{ color: item.color === 'red' ? 'var(--danger)' : undefined }}>
              {item.title}
            </div>
          )}
          {item.message && <div className='text-[var(--muted)]'>{item.message}</div>}
        </div>
      ))}
    </div>
  );
}
