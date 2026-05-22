import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { InboxPage } from '@/pages/InboxPage';
import { CalendrierPage } from '@/pages/CalendrierPage';
import { ComptesPage } from '@/pages/ComptesPage';
import { NewsletterPage } from '@/pages/NewsletterPage';
import { DiscordPage } from '@/pages/DiscordPage';
import { WhatsappPage } from '@/pages/WhatsappPage';
import { VaultPage } from '@/pages/VaultPage';
import { DocumentsListPage } from '@/pages/DocumentsListPage';
import { ContactsListPage } from '@/pages/ContactsListPage';
import { ContactDetailPage } from '@/pages/ContactDetailPage';
import { OrganisationsListPage } from '@/pages/OrganisationsListPage';
import { OrganisationDetailPage } from '@/pages/OrganisationDetailPage';
import { ProjetsListPage } from '@/pages/ProjetsListPage';
import { ProjetDetailPage } from '@/pages/ProjetDetailPage';
import { InteractionsListPage } from '@/pages/InteractionsListPage';
import { TachesListPage } from '@/pages/TachesListPage';
import { EvenementsListPage } from '@/pages/EvenementsListPage';
import { EvenementDetailPage } from '@/pages/EvenementDetailPage';
import { TemplatesListPage } from '@/pages/TemplatesListPage';
import { ComposeEmailPage } from '@/pages/ComposeEmailPage';
import { VuesPage } from '@/pages/VuesPage';
import { AdminUsersPage } from '@/pages/AdminUsersPage';
import { AdminJobsPage } from '@/pages/AdminJobsPage';
import { AdminDbPage } from '@/pages/AdminDbPage';

const wrap = (el: JSX.Element) => <AppLayout>{el}</AppLayout>;

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: wrap(<DashboardPage />) },
  { path: '/inbox', element: wrap(<InboxPage />) },
  { path: '/discord', element: wrap(<DiscordPage />) },
  { path: '/whatsapp', element: wrap(<WhatsappPage />) },
  { path: '/calendrier', element: wrap(<CalendrierPage />) },
  { path: '/contacts', element: wrap(<ContactsListPage />) },
  { path: '/contacts/:id', element: wrap(<ContactDetailPage />) },
  { path: '/organisations', element: wrap(<OrganisationsListPage />) },
  { path: '/organisations/:id', element: wrap(<OrganisationDetailPage />) },
  { path: '/projets', element: wrap(<ProjetsListPage />) },
  { path: '/projets/:id', element: wrap(<ProjetDetailPage />) },
  { path: '/interactions', element: wrap(<InteractionsListPage />) },
  { path: '/taches', element: wrap(<TachesListPage />) },
  { path: '/documents', element: wrap(<DocumentsListPage />) },
  { path: '/coffre', element: wrap(<VaultPage />) },
  { path: '/evenements', element: wrap(<EvenementsListPage />) },
  { path: '/evenements/:id', element: wrap(<EvenementDetailPage />) },
  { path: '/templates', element: wrap(<TemplatesListPage />) },
  { path: '/composer', element: wrap(<ComposeEmailPage />) },
  { path: '/vues', element: wrap(<VuesPage />) },
  { path: '/newsletter', element: wrap(<NewsletterPage />) },
  { path: '/parametres/comptes', element: wrap(<ComptesPage />) },
  { path: '/admin/users', element: wrap(<AdminUsersPage />) },
  { path: '/admin/jobs', element: wrap(<AdminJobsPage />) },
  { path: '/admin/db', element: wrap(<AdminDbPage />) },
  { path: '*', element: <Navigate to="/" replace /> },
]);
