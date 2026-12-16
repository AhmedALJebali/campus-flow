import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Moon } from 'iconsax-react';
import { IconButton, Avatar } from '@/components/ui/primitives';
import { useTheme } from '@/app/theme';
import { useOwner } from '@/data/members';

export function HeaderActions({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const { owner } = useOwner();
  return (
    <div className={clsx('flex items-center', className)}>
      <IconButton
        label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={toggle}
        aria-pressed={theme === 'dark'}
      >
        <Moon size={24} variant="Bold" className="text-ink-muted" />
      </IconButton>
      <Link to="/settings" aria-label="Profile and settings" title="Profile and settings" className="ml-6 block rounded-full">
        <Avatar src={owner?.avatarUrl} name={owner?.fullName ?? 'Me'} size={52} />
      </Link>
    </div>
  );
}
