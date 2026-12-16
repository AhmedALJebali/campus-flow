import clsx from 'clsx';
import { STATUS_LABEL, type TaskStatus } from '@/data/types';

const STATUS_COLOR: Record<TaskStatus, string> = {
  todo: 'text-primary',
  in_progress: 'text-warning',
  completed: 'text-success',
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={clsx(
        'tint-20 inline-flex h-[27px] w-[93px] items-center justify-center rounded-[4.5px] text-xs',
        STATUS_COLOR[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
