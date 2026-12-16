import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { Book1, Category2, Setting2, Task } from 'iconsax-react';

const NAV = [
  { to: '/', label: 'Dashboard', icon: Category2, end: true },
  { to: '/courses', label: 'Courses', icon: Book1, end: false },
  { to: '/tasks', label: 'Tasks', icon: Task, end: false },
  { to: '/settings', label: 'Settings', icon: Setting2, end: false },
] as const;

export function Logo() {
  return <span className="text-[28px] leading-[30px] tracking-normal text-ink">Campus Flow</span>;
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full min-h-[640px] flex-col bg-surface">
      <div className="mt-8 flex h-10 items-center px-8">
        <NavLink to="/" aria-label="Campus Flow dashboard" onClick={onNavigate}>
          <Logo />
        </NavLink>
      </div>
      <nav aria-label="Main" className="mt-[76px] flex flex-col gap-[10px] px-6">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              clsx(
                'flex h-12 items-center gap-4 rounded-pill py-[13px] pl-4 pr-[26px] transition-colors',
                isActive
                  ? 'w-[184px] bg-primary-hover text-sm text-[#f9fafc] dark:text-[#cdd1d6]'
                  : 'w-[160px] text-[13px] text-ink hover:bg-surface-soft dark:text-[#cdd1d6]',
              )
            }
          >
            <Icon size={22} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
