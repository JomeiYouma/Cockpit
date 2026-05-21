import type { Express } from 'express';
import { authRouter } from './auth';
import { usersRouter } from './users';
import { organisationsRouter } from './organisations';
import { contactsRouter } from './contacts';
import { projetsRouter } from './projets';
import { interactionsRouter } from './interactions';
import { actionsRouter } from './actions';
import { evenementsRouter } from './evenements';
import { templatesRouter } from './templates';
import { gmailRouter } from './gmail';
import { mailingRouter } from './mailing';
import { vuesRouter } from './vues';
import { jobsRouter } from './jobs';
import { searchRouter } from './search';
import { adminSchemaRouter } from './adminSchema';
import { adminDbRouter } from './adminDb';
import { publicRouter } from './public';

export function mountRoutes(app: Express): void {
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/organisations', organisationsRouter);
  app.use('/api/contacts', contactsRouter);
  app.use('/api/projets', projetsRouter);
  app.use('/api/interactions', interactionsRouter);
  app.use('/api/actions', actionsRouter);
  app.use('/api/evenements', evenementsRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/gmail', gmailRouter);
  app.use('/api/mailing', mailingRouter);
  app.use('/api/vues', vuesRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/admin/schema', adminSchemaRouter);
  app.use('/api/admin/db', adminDbRouter);
  app.use('/api/public', publicRouter);
}
