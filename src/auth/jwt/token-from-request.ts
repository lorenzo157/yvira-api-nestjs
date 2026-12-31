import { Request } from 'express';
import { ExtractJwt } from 'passport-jwt';

const fromHeader = ExtractJwt.fromAuthHeaderAsBearerToken();

// The web sends the token in the httpOnly cookie and the app in the Authorization header
export const tokenFromRequest = (req: Request): string | null => req.cookies?.access_token || fromHeader(req);
