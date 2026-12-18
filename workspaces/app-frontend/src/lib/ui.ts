import { notifications } from '@mantine/notifications';
import { ApiError } from './api';

export function showError(error: unknown, fallback: string) {
  let message = fallback;
  if (error instanceof ApiError) {
    message = error.message || fallback;
  } else if (error instanceof Error && error.message) {
    message = error.message;
  }
  notifications.show({ title: fallback, message, color: 'red' });
}

export function showSuccess(message: string) {
  notifications.show({ message, color: 'teal' });
}
