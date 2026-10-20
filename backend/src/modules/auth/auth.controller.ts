import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { AuthService, ABSOLUTE_SESSION_LIFETIME_MS } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';
import { SESSION_COOKIE_NAME } from '../../common/guards/auth.guard.js';

@Controller('auth')
export class AuthController {
  private readonly isSecureCookie: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    this.isSecureCookie =
      this.configService.get('NODE_ENV') === 'production' ||
      this.configService.get('COOKIE_SECURE') === 'true';
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute to prevent brute-force
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];

    const { rawToken, user } = await this.authService.login(
      loginDto,
      ipAddress,
      userAgent,
    );

    // Issue secure HttpOnly session cookie
    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: this.isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: ABSOLUTE_SESSION_LIFETIME_MS,
    });

    return { user };
  }

  @Roles(Role.ADMIN, Role.WEIGHER, Role.CASHIER)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] || req.headers.authorization?.replace('Bearer ', '');
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];

    if (rawToken) {
      await this.authService.logout(rawToken, user.id, ipAddress, userAgent);
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: this.isSecureCookie,
      sameSite: 'lax',
      path: '/',
    });

    return { message: 'Logged out successfully' };
  }

  @Roles(Role.ADMIN, Role.WEIGHER, Role.CASHIER)
  @Get('me')
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  @Roles(Role.ADMIN, Role.WEIGHER, Role.CASHIER)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() changePasswordDto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] || req.headers.authorization?.replace('Bearer ', '');
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];

    await this.authService.changePassword(
      userId,
      changePasswordDto,
      rawToken,
      ipAddress,
      userAgent,
    );

    return { message: 'Password changed successfully' };
  }
}
