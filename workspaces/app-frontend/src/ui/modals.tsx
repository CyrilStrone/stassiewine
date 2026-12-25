import { useEffect, useState } from 'react';
import { Button, Modal, Stack } from './core';

interface ConfirmState {
  id: number;
  title?: string;
  children?: any;
  labels?: { confirm?: string; cancel?: string };
  confirmProps?: Record<string, any>;
  onConfirm?: () => void;
}

let nextId = 1;
let current: ConfirmState | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const modals = {
  openConfirmModal(input: Omit<ConfirmState, 'id'>) {
    current = { id: nextId++, ...input };
    emit();
  },
};

export function ModalsProvider({ children }: { children: any }) {
  const [state, setState] = useState<ConfirmState | null>(current);
  useEffect(() => {
    const listener = () => setState(current);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const close = () => {
    current = null;
    emit();
  };
  return (
    <>
      {children}
      <Modal opened={state !== null} onClose={close} title={state?.title} size='sm'>
        {state && (
          <Stack gap='md'>
            <div>{state.children}</div>
            <div className='flex justify-end gap-2'>
              <Button variant='default' onClick={close}>
                {state.labels?.cancel ?? 'Cancel'}
              </Button>
              <Button
                variant={state.confirmProps?.variant === 'light' ? 'light' : 'filled'}
                color={state.confirmProps?.color === 'red' ? 'red' : state.confirmProps?.color}
                onClick={() => {
                  state.onConfirm?.();
                  close();
                }}
              >
                {state.labels?.confirm ?? 'Confirm'}
              </Button>
            </div>
          </Stack>
        )}
      </Modal>
    </>
  );
}
