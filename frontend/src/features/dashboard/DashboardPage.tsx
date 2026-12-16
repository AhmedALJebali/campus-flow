import { useDisplayPrefs } from '@/app/prefs';
import { HeaderActions } from '@/components/layout/HeaderActions';
import { useNow } from '@/lib/useNow';
import { DashboardOverview } from './Overview';

export default function DashboardPage() {
  const prefs = useDisplayPrefs();
  const now = useNow();
  return (
    <div className="px-4 pb-10 pt-6 sm:px-8 xl:pt-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-[32px] font-semibold tracking-[-0.004em] text-ink-strong">Dashboard</h1>
        <HeaderActions className="hidden lg:flex" />
      </header>
      <DashboardOverview prefs={prefs} now={now} />
    </div>
  );
}
