import { Toast, toast } from '@heroui/react';

export const notifications = {
  show(input: { title?: string; message?: string; color?: string }) {
    const { title, message, color } = input;
    const text = title ?? message ?? '';
    const description = title && message ? message : undefined;
    const options = { description, timeout: 4500 };
    if (color === 'red' || color === 'danger') toast.danger(text, options);
    else if (color === 'teal' || color === 'green' || color === 'success') toast.success(text, options);
    else if (color === 'orange' || color === 'yellow' || color === 'warning') toast.warning(text, options);
    else if (color === 'blue' || color === 'accent' || color === 'primary') toast.info(text, options);
    else toast(text, options);
  },
};

export function Notifications(_props: Record<string, any>) {
  return <Toast.Provider placement='top end' maxVisibleToasts={3} />;
}
