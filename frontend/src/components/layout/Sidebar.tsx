import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Inbox,
  MessagesSquare,
  Phone,
  CalendarDays,
  Users,
  Building2,
  FolderKanban,
  MessageSquare,
  CheckSquare,
  Calendar,
  FileText,
  FolderArchive,
  KeyRound,
  LineChart,
  Megaphone,
  ShieldCheck,
  Cog,
  Database,
  AtSign,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { useMe } from '@/hooks/useAuth';
import { useUsersList } from '@/hooks/useUsers';

interface NavItem {
  label: string;
  to: string;
  icon: typeof Home;
}

const mainItems: NavItem[] = [
  { label: 'Tableau de bord', to: '/', icon: Home },
  { label: 'Inbox', to: '/inbox', icon: Inbox },
  { label: 'Discord', to: '/discord', icon: MessagesSquare },
  { label: 'WhatsApp', to: '/whatsapp', icon: Phone },
  { label: 'Calendrier', to: '/calendrier', icon: CalendarDays },
  { label: 'Contacts', to: '/contacts', icon: Users },
  { label: 'Organisations', to: '/organisations', icon: Building2 },
  { label: 'Projets', to: '/projets', icon: FolderKanban },
  { label: 'Interactions', to: '/interactions', icon: MessageSquare },
  { label: 'Tâches', to: '/taches', icon: CheckSquare },
  { label: 'Documents', to: '/documents', icon: FolderArchive },
  { label: 'Coffre-fort', to: '/coffre', icon: KeyRound },
  { label: 'Événements', to: '/evenements', icon: Calendar },
  { label: 'Templates', to: '/templates', icon: FileText },
  { label: 'Newsletter', to: '/newsletter', icon: Megaphone },
  { label: 'Vues', to: '/vues', icon: LineChart },
];

function NavItemLink({ item, rightSlot }: { item: NavItem; rightSlot?: ReactNode }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors',
          isActive
            ? 'bg-brand-50 text-brand-700 font-medium'
            : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
        )
      }
    >
      <item.icon className="h-4 w-4" />
      <span className="flex-1">{item.label}</span>
      {rightSlot}
    </NavLink>
  );
}

function PendingPastille({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      aria-label={`${count} compte(s) en attente d'activation`}
      title="Comptes en attente d'activation"
      className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold text-white"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function Sidebar() {
  const [logoFailed, setLogoFailed] = useState(false);
  const { data: me } = useMe();
  const isAdmin = me?.user?.role === 'admin';

  // Pastille en attente d'activation : seulement requêté pour les admins (les autres
  // n'ont pas accès au endpoint GET /api/users).
  const usersQuery = useUsersList();
  const pendingCount =
    isAdmin && usersQuery.data ? usersQuery.data.users.filter((u) => !u.actif).length : 0;

  return (
    <aside className="hidden w-60 shrink-0 border-r border-ink-200 bg-surface md:flex md:flex-col">
      <div className="flex h-16 items-center border-b border-ink-200 px-5">
        <div className="flex items-center gap-2.5">
          {logoFailed ? (
            <div className="h-8 w-8 rounded-md bg-brand-600" aria-hidden />
          ) : (
            <img
              src="/logo.png"
              alt="Cockpit"
              className="h-8 w-auto"
              onError={() => setLogoFailed(true)}
            />
          )}
          <div className="leading-tight">
            <div className="text-sm font-semibold text-ink-900">Cockpit</div>
            <div className="text-xs text-ink-500">perso</div>
          </div>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
        {mainItems.map((item) => (
          <NavItemLink key={item.to} item={item} />
        ))}
        <div className="mt-3 mb-1 px-3 text-xs font-medium uppercase tracking-wide text-ink-400">
          Paramètres
        </div>
        <NavItemLink
          item={{ label: 'Comptes mail', to: '/parametres/comptes', icon: AtSign }}
        />
        {isAdmin ? (
          <>
            <div className="mt-3 mb-1 px-3 text-xs font-medium uppercase tracking-wide text-ink-400">
              Administration
            </div>
            <NavItemLink
              item={{ label: 'Utilisateurs', to: '/admin/users', icon: ShieldCheck }}
              rightSlot={<PendingPastille count={pendingCount} />}
            />
            <NavItemLink item={{ label: 'Jobs', to: '/admin/jobs', icon: Cog }} />
            <NavItemLink item={{ label: 'Modèle BDD', to: '/admin/db', icon: Database }} />
          </>
        ) : null}
      </nav>
      <div className="border-t border-ink-200 p-3 text-xs text-ink-400">
        v0.1 — dev local
      </div>
    </aside>
  );
}
