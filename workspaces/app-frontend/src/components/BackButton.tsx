import { Link } from '@tanstack/react-router';
import { Button } from '@ui/core';
import { ArrowLeft } from './ui/icon';

interface BackButtonProps {
  to: string;
  label: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
}

/** Единая кнопка «Назад» с иконкой и нормальными боковыми отступами. */
export function BackButton({ to, label, params, search }: BackButtonProps) {
  return (
    <Button
      component={Link as any}
      to={to}
      params={params}
      search={search}
      variant='subtle'
      size='sm'
      w='fit-content'
      leftSection={<ArrowLeft size={16} />}
    >
      {label}
    </Button>
  );
}
