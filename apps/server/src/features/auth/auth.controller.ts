import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";

import { parseToMs } from "../../common/utils/duration.util.js";
import {
  AccessTokenGuard,
  RefreshTokenGuard,
} from "../../common/security/auth.guards.js";
import { CurrentUser } from "../../common/security/current-user.decorator.js";
import type { AuthUser } from "../../common/security/auth-user.type.js";
import {
  confirmPasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  signinSchema,
  signupSchema,
  verifyEmailSchema,
  type ConfirmPasswordInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type SigninInput,
  type SignupInput,
  type VerifyEmailInput,
} from "./auth.schema.js";
import { AuthService } from "./auth.service.js";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe.js";
import { authCookieOptions, clearAuthCookies } from "./auth-cookies.util.js";
import AppError from "../../common/errors/app-error.js";

type CookieRequest = Request & {
  cookies?: Record<string, string | undefined>;
};

export const MOBILE_CLIENT_HEADER = "x-client-type";
export const MOBILE_REFRESH_HEADER = "x-refresh-token";

function isMobileRequest(request: Request): boolean {
  const value = request.headers[MOBILE_CLIENT_HEADER];
  const clientType = Array.isArray(value) ? value[0] : value;
  return clientType?.toLowerCase() === "mobile";
}

function getHeaderToken(request: Request, name: string): string | undefined {
  const value = request.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("signup")
  @HttpCode(HttpStatus.OK)
  async signup(
    @Body(new ZodValidationPipe(signupSchema)) body: SignupInput,
  ) {
    await this.authService.signup(body);
    return { message: "Check your inbox for a verification code" };
  }

  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.authService.verifyEmail(body, {
      ip: request.ip,
      userAgent: request.get("user-agent"),
    });
    if (isMobileRequest(request)) {
      return { token: tokens.accessToken, refreshToken: tokens.refreshToken };
    }
    this.setRefreshTokenCookie(tokens.refreshToken, response);
    return { token: tokens.accessToken };
  }

  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  async resendVerification(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const retryAfterSeconds = await this.authService.resendVerificationCode(body.email);
    if (retryAfterSeconds > 0) {
      response.setHeader("Retry-After", retryAfterSeconds.toString());
    }
    return {
      message: "If the account needs verification, a code has been sent",
      retryAfterSeconds,
    };
  }

  @Post("signin")
  @HttpCode(HttpStatus.OK)
  async signin(
    @Body(new ZodValidationPipe(signinSchema)) body: SigninInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.authService.signin(body, {
      ip: request.ip,
      userAgent: request.get("user-agent"),
    });
    if (isMobileRequest(request)) {
      return { token: tokens.accessToken, refreshToken: tokens.refreshToken };
    }
    this.setRefreshTokenCookie(tokens.refreshToken, response);
    return { token: tokens.accessToken };
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RefreshTokenGuard)
  async logout(
    @Req() request: CookieRequest & Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const refreshToken =
      getHeaderToken(request, MOBILE_REFRESH_HEADER) ??
      request.cookies?.refreshToken;
    if (!refreshToken) throw new AppError("Refresh token must be provided", 401);
    await this.authService.logout(refreshToken);
    if (!isMobileRequest(request)) clearAuthCookies(response);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @UseGuards(RefreshTokenGuard)
  async refresh(@Req() request: CookieRequest & Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken =
      getHeaderToken(request, MOBILE_REFRESH_HEADER) ??
      request.cookies?.refreshToken;
    if (!refreshToken) throw new AppError("Refresh token must be provided", 401);
    const tokens = await this.authService.refresh(refreshToken, {
      ip: request.ip,
      userAgent: request.get("user-agent"),
    });
    if (isMobileRequest(request)) {
      return { token: tokens.accessToken, refreshToken: tokens.refreshToken };
    }
    this.setRefreshTokenCookie(tokens.refreshToken, response);
    return { token: tokens.accessToken };
  }

  @Post("password/forgot")
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
  ) {
    await this.authService.forgotPassword(body);
    return { message: "Check your inbox for a reset link" };
  }

  @Post("password/reset")
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput) {
    await this.authService.resetPassword(body);
    return { message: "Password reset successfully" };
  }

  @Post("confirm-password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  async confirmPassword(
    @Body(new ZodValidationPipe(confirmPasswordSchema)) body: ConfirmPasswordInput,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const sudoToken = await this.authService.confirmPassword(body, user.email);
    if (isMobileRequest(request)) {
      response.status(HttpStatus.OK);
      response.send({ sudoToken });
      return;
    }
    this.setSudoToken(sudoToken, response);
  }

  private setRefreshTokenCookie(refreshToken: string, response: Response): void {
    response.cookie("refreshToken", refreshToken, {
      ...authCookieOptions,
      maxAge: parseToMs(process.env.REFRESH_TOKEN_EXPIRES_IN!),
    });
  }

  private setSudoToken(sudoToken: string, response: Response): void {
    response.cookie("sudoToken", sudoToken, {
      ...authCookieOptions,
      maxAge: parseToMs(process.env.SUDO_TOKEN_EXPIRES_IN!),
    });
  }
}
