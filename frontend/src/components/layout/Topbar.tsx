import { Menu } from 'lucide-react';
import { useMe } from '@/hooks/useAuth';
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher';
import { NotificationsBell } from '@/components/layout/NotificationsBell';
import { GlobalSearch } from '@/components/layout/GlobalSearch';

interface TopbarProps {
  /** Ouvre le drawer Sidebar sur mobile. Non utilisé sur desktop md+. */
  onOpenMobileSidebar?: () => void;
}

export function Topbar({ onOpenMobileSidebar }: TopbarProps) {
  const { data } = useMe();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-ink-200 bg-surface px-4 md:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Ouvrir le menu"
          className="rounded-md p-2 text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <ThemeSwitcher />
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-4">
        {data?.user ? <NotificationsBell /> : null}
      </div>
    </header>
  );
}
