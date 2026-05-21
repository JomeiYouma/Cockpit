import { LogOut, User as UserIcon } from 'lucide-react';
import { useMe, useLogout } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher';
import { NotificationsBell } from '@/components/layout/NotificationsBell';
import { GlobalSearch } from '@/components/layout/GlobalSearch';

export function Topbar() {
  const { data } = useMe();
  const logoutMutation = useLogout();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-ink-200 bg-surface px-6">
      <div className="flex items-center gap-3">
        <ThemeSwitcher />
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-4">
        {data?.user ? (
          <>
            <NotificationsBell />
            <div className="flex items-center gap-2 text-sm">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                <UserIcon className="h-4 w-4" />
              </div>
              <div className="hidden text-right leading-tight md:block">
                <div className="font-medium text-ink-900">{data.user.nomComplet}</div>
                <div className="text-xs text-ink-500">{data.user.email}</div>
              </div>
              <Badge tone={data.user.role === 'admin' ? 'brand' : 'neutral'} className="ml-1">
                {data.user.role}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={() => logoutMutation.mutate()}
              loading={logoutMutation.isPending}
            >
              Déconnexion
            </Button>
          </>
        ) : null}
      </div>
    </header>
  );
}
