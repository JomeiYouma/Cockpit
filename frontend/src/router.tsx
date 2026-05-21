import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ContactsListPage } from '@/pages/ContactsListPage';
import { ContactDetailPage } from '@/pages/ContactDetailPage';
import { ContactImportPage } from '@/pages/ContactImportPage';
import { OrganisationsListPage } from '@/pages/OrganisationsListPage';
import { OrganisationDetailPage } from '@/pages/OrganisationDetailPage';
import { ProjetsListPage } from '@/pages/ProjetsListPage';
import { ProjetDetailPage } from '@/pages/ProjetDetailPage';
import { InteractionsListPage } from '@/pages/InteractionsListPage';
import { ActionsListPage } from '@/pages/ActionsListPage';
import { EvenementsListPage } from '@/pages/EvenementsListPage';
import { EvenementDetailPage } from '@/pages/EvenementDetailPage';
import { TemplatesListPage } from '@/pages/TemplatesListPage';
import { ComposeEmailPage } from '@/pages/ComposeEmailPage';
import { MailingPage } from '@/pages/MailingPage';
import { VuesPage } from '@/pages/VuesPage';
import { AdminUsersPage } from '@/pages/AdminUsersPage';
import { AdminJobsPage } from '@/pages/AdminJobsPage';
import { AdminSchemaPage } from '@/pages/AdminSchemaPage';
import { AdminDbPage } from '@/pages/AdminDbPage';

const wrap = (el: JSX.Element) => <AppLayout>{el}</AppLayout>;

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: wrap(<DashboardPage />) },
  { path: '/contacts', element: wrap(<ContactsListPage />) },
  { path: '/contacts/import', element: wrap(<ContactImportPage />) },
  { path: '/contacts/:id', element: wrap(<ContactDetailPage />) },
  { path: '/organisations', element: wrap(<OrganisationsListPage />) },
  { path: '/organisations/:id', element: wrap(<OrganisationDetailPage />) },
  { path: '/projets', element: wrap(<ProjetsListPage />) },
  { path: '/projets/:id', element: wrap(<ProjetDetailPage />) },
  { path: '/interactions', element: wrap(<InteractionsListPage />) },
  { path: '/actions', element: wrap(<ActionsListPage />) },
  { path: '/evenements', element: wrap(<EvenementsListPage />) },
  { path: '/evenements/:id', element: wrap(<EvenementDetailPage />) },
  { path: '/templates', element: wrap(<TemplatesListPage />) },
  { path: '/composer', element: wrap(<ComposeEmailPage />) },
  { path: '/mailing', element: wrap(<MailingPage />) },
  { path: '/vues', element: wrap(<VuesPage />) },
  { path: '/admin/users', element: wrap(<AdminUsersPage />) },
  { path: '/admin/jobs', element: wrap(<AdminJobsPage />) },
  { path: '/admin/schema', element: wrap(<AdminSchemaPage />) },
  { path: '/admin/db', element: wrap(<AdminDbPage />) },
  { path: '*', element: <Navigate to="/" replace /> },
]);
