import type { Express } from 'express';
import { authRouter } from './auth';
import { integrationsGoogleRouter } from './integrationsGoogle';
import { usersRouter } from './users';
import { organisationsRouter } from './organisations';
import { contactsRouter } from './contacts';
import { projetsRouter } from './projets';
import { interactionsRouter } from './interactions';
import { tachesRouter } from './taches';
import { evenementsRouter } from './evenements';
import { templatesRouter } from './templates';
import { gmailRouter } from './gmail';
import { emailAccountsRouter } from './emailAccounts';
import { calendarRouter } from './calendar';
import { vuesRouter } from './vues';
import { jobsRouter } from './jobs';
import { searchRouter } from './search';
import { adminDbRouter } from './adminDb';

export function mountRoutes(app: Express): void {
  app.use('/api/auth', authRouter);
  app.use('/api/integrations/google', integrationsGoogleRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/organisations', organisationsRouter);
  app.use('/api/contacts', contactsRouter);
  app.use('/api/projets', projetsRouter);
  app.use('/api/interactions', interactionsRouter);
  app.use('/api/taches', tachesRouter);
  app.use('/api/evenements', evenementsRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/gmail', gmailRouter);
  app.use('/api/email-accounts', emailAccountsRouter);
  app.use('/api/calendar', calendarRouter);
  app.use('/api/vues', vuesRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/admin/db', adminDbRouter);
}
