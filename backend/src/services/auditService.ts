import type { Request } from 'express';
import { pool } from '../config/db';
import { logger } from '../config/logger';

interface AuditInput {
  type: string;
  entiteType?: string;
  entiteId?: number;
  actorUserId?: number;
  payload?: unknown;
  req?: Request;
}

/**
 * Writes an entry to audit_log. Must never block a business request: if the
 * write fails, the error is logged and execution continues.
 */
export const auditService = {
  async log(input: AuditInput): Promise<void> {
    try {
      await pool.query(
        `INSERT INTO audit_log
           (type_event, entite_type, entite_id, user_acteur, payload, ip_source, user_agent)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          input.type,
          input.entiteType ?? null,
          input.entiteId ?? null,
          input.actorUserId ?? null,
          input.payload ? JSON.stringify(input.payload) : null,
          input.req?.ip ?? null,
          input.req?.get('user-agent') ?? null,
        ],
      );
    } catch (err) {
      logger.error({ err, audit: input.type }, 'Failed to write audit_log');
    }
  },
};
