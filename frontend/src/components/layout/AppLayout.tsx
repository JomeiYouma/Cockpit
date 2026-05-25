import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { AuthGuard } from './AuthGuard';
import { KeyboardShortcuts } from './KeyboardShortcuts';

export function AppLayout({ children }: { children: ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();

  // Ferme le drawer après navigation (sinon il reste ouvert au-dessus du
  // nouveau contenu sur mobile).
  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  return (
    <AuthGuard>
      <div className="flex h-screen w-screen overflow-hidden bg-page">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />
          <main className="min-h-0 flex-1 overflow-y-auto p-6">{children}</main>
        </div>
      </div>
      <KeyboardShortcuts />
    </AuthGuard>
  );
}
