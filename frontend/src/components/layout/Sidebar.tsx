import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Inbox,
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
  NotebookPen,
  ShieldCheck,
  Cog,
  Database,
  AtSign,
  LogOut,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { useMe, useLogout } from '@/hooks/useAuth';
import { useUsersList } from '@/hooks/useUsers';

interface NavItem {
  label: string;
  to: string;
  icon: typeof Home;
}

interface NavSection {
  /** null = pas de titre (utilisé pour l'item Tableau de bord en tête). */
  title: string | null;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: null,
    items: [{ label: 'Tableau de bord', to: '/', icon: Home }],
  },
  {
    title: 'Hub',
    items: [
      { label: 'Inbox', to: '/inbox', icon: Inbox },
      { label: 'Calendrier', to: '/calendrier', icon: CalendarDays },
      { label: 'Tâches', to: '/taches', icon: CheckSquare },
    ],
  },
  {
    title: 'Données',
    items: [
      { label: 'Contacts', to: '/contacts', icon: Users },
      { label: 'Organisations', to: '/organisations', icon: Building2 },
      { label: 'Projets', to: '/projets', icon: FolderKanban },
      { label: 'Événements', to: '/evenements', icon: Calendar },
      { label: 'Interactions', to: '/interactions', icon: MessageSquare },
    ],
  },
  {
    title: 'Productivité',
    items: [
      { label: 'Templates', to: '/templates', icon: FileText },
      { label: 'Newsletter', to: '/newsletter', icon: Megaphone },
      { label: 'Vues', to: '/vues', icon: LineChart },
    ],
  },
  {
    title: 'Archives',
    items: [
      { label: 'Notes', to: '/notes', icon: NotebookPen },
      { label: 'Documents', to: '/documents', icon: FolderArchive },
      { label: 'Coffre-fort', to: '/coffre', icon: KeyRound },
    ],
  },
];

function SectionHeading({ title }: { title: string }) {
  return (
    <div className="mt-3 mb-1 px-3 text-xs font-medium uppercase tracking-wide text-ink-400">
      {title}
    </div>
  );
}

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

interface SidebarProps {
  /** Ouvert sur mobile (drawer overlay). Sur desktop md+, la sidebar est
   *  toujours visible et cette prop est ignorée. */
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const { data: me } = useMe();
  const isAdmin = me?.user?.role === 'admin';
  const logoutMutation = useLogout();

  // Pastille en attente d'activation : seulement requêté pour les admins (les autres
  // n'ont pas accès au endpoint GET /api/users).
  const usersQuery = useUsersList();
  const pendingCount =
    isAdmin && usersQuery.data ? usersQuery.data.users.filter((u) => !u.actif).length : 0;

  const content = (
    <>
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
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-sm font-semibold text-ink-900">Cockpit</div>
            {me?.user ? (
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs text-ink-500" title={me.user.email}>
                  {me.user.nomComplet}
                </span>
                <button
                  type="button"
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  aria-label="Déconnexion"
                  title="Déconnexion"
                  className="rounded p-0.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="text-xs text-ink-500">perso</div>
            )}
          </div>
        </div>
        {/* Bouton fermer (mobile uniquement) */}
        <button
          type="button"
          onClick={onMobileClose}
          aria-label="Fermer le menu"
          className="ml-auto rounded p-1 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 md:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
        {navSections.map((section, i) => (
          <div key={section.title ?? `section-${i}`}>
            {section.title ? <SectionHeading title={section.title} /> : null}
            {section.items.map((item) => (
              <NavItemLink key={item.to} item={item} />
            ))}
          </div>
        ))}
        <SectionHeading title="Administration" />
        <NavItemLink
          item={{ label: 'Comptes mail', to: '/parametres/comptes', icon: AtSign }}
        />
        {isAdmin ? (
          <>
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
    </>
  );

  return (
    <>
      {/* Sidebar fixe desktop */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-ink-200 bg-surface md:flex">
        {content}
      </aside>

      {/* Drawer mobile : overlay + panneau */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={onMobileClose}
            aria-hidden
          />
          <aside className="relative z-50 flex h-full w-64 max-w-[85%] flex-col border-r border-ink-200 bg-surface shadow-xl">
            {content}
          </aside>
        </div>
      ) : null}
    </>
  );
}
