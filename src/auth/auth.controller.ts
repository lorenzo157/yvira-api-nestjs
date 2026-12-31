import { Controller, Get, Post, Request, UnauthorizedException, UseGuards, Res } from '@nestjs/common';
import { Request as Req, Response } from 'express';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './local/local-auth.guard'; // We'll create this guard to handle login
import { ApiTags } from '@nestjs/swagger';
import { JWT_COOKIE_OPTIONS } from '../utils/constants';
import { Public } from './public.decorator';
import { AuthRequest } from './auth-request';
import { tokenFromRequest } from './jwt/token-from-request';
import { Users } from '../user/entities/Users';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('check')
  async checkAuth(@Request() req: Req): Promise<{ authenticated: boolean; roleName?: string }> {
    try {
      const { role } = await this.authService.validateToken(tokenFromRequest(req));
      return { authenticated: true, roleName: role };
    } catch (error) {
      if (error instanceof UnauthorizedException) return { authenticated: false };
      throw error;
    }
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(@Request() req: { user: Users }, @Res({ passthrough: true }) res: Response) {
    const access_token = await this.authService.openSession(req.user);

    // Set JWT as HttpOnly cookie for web clients
    res.cookie('access_token', access_token, JWT_COOKIE_OPTIONS);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, passwordResetToken, role, ...user } = req.user;

    // Also return token in body for mobile clients
    return {
      user: { ...user, roleName: role?.roleName },
      access_token,
    };
  }

  @Post('logout')
  async logout(@Request() req: AuthRequest, @Res({ passthrough: true }) res: Response) {
    await this.authService.closeSession(req.user);
    res.clearCookie('access_token', {
      httpOnly: JWT_COOKIE_OPTIONS.httpOnly,
      secure: JWT_COOKIE_OPTIONS.secure,
      sameSite: JWT_COOKIE_OPTIONS.sameSite,
    });
    return { message: 'Logged out' };
  }

  @Get('getStatus')
  async getStatus(@Request() req) {
    return {
      url: req.url,
      method: req.method,
      headers: req.headers,
      query: req.query,
    };
  }
}
