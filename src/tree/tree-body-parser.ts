import { json, NextFunction, Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { tokenFromRequest } from '../auth/jwt/token-from-request';

const TREE_PATH = /^\/project\/\d+\/tree(\/\d+)?\/?$/;

// Saving a tree is the only request that carries a photo. The session is checked before reading it,
// so that somebody without an account cannot fill the memory of the server
export const treeBodyParser = (authService: AuthService) => {
  const parseBody = json({ limit: '50mb' });

  return (req: Request, res: Response, next: NextFunction) => {
    if (!['POST', 'PUT'].includes(req.method) || !TREE_PATH.test(req.path)) return next();

    authService.validateToken(tokenFromRequest(req)).then(() => parseBody(req, res, next), next);
  };
};
