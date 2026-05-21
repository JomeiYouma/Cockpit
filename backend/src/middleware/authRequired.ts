import type { RequestHandler } from 'express';
import { userRepository } from '../repositories/userRepository';
import { UnauthorizedError } from '../lib/errors';

export const authRequired: RequestHandler = async (req, _res, next) => {
  try {
    const userId = req.session.userId;
    if (!userId) {
      throw new UnauthorizedError();
    }
    const user = await userRepository.findById(userId);
    if (!user || !user.actif) {
      req.session.destroy(() => undefined);
      throw new UnauthorizedError();
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
