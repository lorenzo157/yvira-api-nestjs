import { forwardRef, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { UserService } from '../user/user.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Users } from '../user/entities/Users';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'crypto';
import { EnvVars } from '../config-loader';
import { ClosedSession } from './entities/ClosedSession';
import { LoginAttempts } from './login-attempts';
import { Session } from './auth-request';

export interface TokenPayload {
  idUser: number;
  passwordMark: string;
  jti: string;
  exp: number;
}

@Injectable()
export class AuthService {
  private readonly pepper: Buffer;
  private readonly unusedHash: Promise<string>;

  constructor(
    @Inject(forwardRef(() => UserService)) private readonly userService: UserService,
    @InjectRepository(ClosedSession) private readonly closedSessionRepository: Repository<ClosedSession>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly loginAttempts: LoginAttempts,
  ) {
    this.pepper = Buffer.from(this.configService.get<string>(EnvVars.passwordPepper));
    this.unusedHash = this.hashPassword(randomUUID());
  }

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 4 * 1024, // 4 MB
      secret: this.pepper,
    });
  }

  async verifyPassword(plain: string, hash: string): Promise<boolean> {
    return argon2.verify(hash, plain, {
      secret: this.pepper,
    });
  }

  async validateUserByEmail(email: string, pass: string): Promise<Users> {
    this.loginAttempts.register(email);

    const user = await this.userService.findByEmail(email);
    // The answer and the time it takes are the same whether the email exists or not, so nobody can find out who has an account
    const isPasswordValid = await this.verifyPassword(pass, user?.password ?? (await this.unusedHash));
    if (!user || !isPasswordValid) {
      // The app compares this text to show "Credenciales incorrectas"
      throw new UnauthorizedException('Invalid credentials');
    }

    this.loginAttempts.clear(email);
    return user;
  }

  async openSession(user: Users): Promise<string> {
    return this.jwtService.signAsync({ idUser: user.idUser, passwordMark: this.passwordMark(user) }, { jwtid: randomUUID() });
  }

  // Changing the password closes every session of the user. This one opens a new one for whoever has just changed their own
  async reopenSession(idUser: number): Promise<string> {
    return this.openSession(await this.userService.findWithRole(idUser));
  }

  async closeSession({ idSession, expiresAt }: Session): Promise<void> {
    await this.closedSessionRepository.upsert({ idSession, expiresAt }, ['idSession']);
    // The expired ones are rejected anyway
    await this.closedSessionRepository.delete({ expiresAt: LessThan(new Date()) });
  }

  async validateToken(token: string | null): Promise<Session> {
    let payload: TokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }
    return this.validateSession(payload);
  }

  async validateSession(payload: TokenPayload): Promise<Session> {
    const user = await this.userService.findWithRole(payload.idUser);

    if (!user || payload.passwordMark !== this.passwordMark(user)) {
      throw new UnauthorizedException();
    }
    if (await this.closedSessionRepository.existsBy({ idSession: payload.jti })) {
      throw new UnauthorizedException();
    }

    return {
      idUser: user.idUser,
      firstName: user.firstName,
      role: user.role?.roleName,
      idSession: payload.jti,
      expiresAt: new Date(payload.exp * 1000),
    };
  }

  // Goes inside the token: it stops matching when the password changes
  private passwordMark(user: Users): string {
    return createHash('sha256').update(user.password).digest('hex').slice(0, 16);
  }

  async validateRoleByUserId(idUser: number, requiredRoles: string[]) {
    const userRole = await this.userService.findRoleByIdUser(idUser);
    return requiredRoles.includes(userRole);
  }
}
