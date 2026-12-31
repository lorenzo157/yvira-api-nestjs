import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { AuthService, TokenPayload } from '../auth.service';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../../config-loader';
import { Session } from '../auth-request';
import { tokenFromRequest } from './token-from-request';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: tokenFromRequest,
      secretOrKey: configService.get(EnvVars.secretKey),
      ignoreExpiration: false,
      passReqToCallback: false,
    });
  }

  async validate(payload: TokenPayload): Promise<Session> {
    return this.authService.validateSession(payload);
  }
}
