import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import * as authService from '../services/auth.service';
import { BadRequestError, UnauthorizedError } from '../utils/errors';

const REFRESH_COOKIE_NAME = 'vybe_refresh_token';
const OAUTH_STATE_COOKIE = 'vybe_oauth_state';

function getRequestContext(req: Request): authService.RequestContext {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

function setRefreshCookie(res: Response, refreshToken: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.isProduction,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/api/v1/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.isProduction,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  });
}

export async function getProviders(_req: Request, res: Response): Promise<void> {
  res.json({
    success: true,
    data: {
      google: env.googleOAuthEnabled,
      emailVerification: env.smtpEnabled,
    },
  });
}

export async function signup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.signup(req.body, getRequestContext(req));
    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    res.status(201).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login(req.body, getRequestContext(req));
    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new UnauthorizedError('No refresh token cookie present');
    }
    const result = await authService.refreshSession(token, getRequestContext(req));
    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.user) {
      await authService.logoutSession(req.user.sessionId, req.user.id);
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.getCurrentUser(req.user!.id);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.verifyEmail(req.body.token);
    res.json({ success: true, message: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resendVerification(req.user!.id);
    res.json({ success: true, message: 'Verification email sent' });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.requestPasswordReset(req.body.email);
    res.json({
      success: true,
      message: 'If an account matches that email, password reset instructions have been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resetPassword(req.body.token, req.body.password);
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Password updated. Please sign in with your new password.' });
  } catch (err) {
    next(err);
  }
}

export async function listSessions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await authService.getSessionsAndActivity(req.user!.id, req.user!.sessionId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function revokeSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.revokeUserSession(req.user!.id, String(req.params.sessionId));
    res.json({ success: true, message: 'Session revoked' });
  } catch (err) {
    next(err);
  }
}

export async function registerDeviceKey(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.registerDevicePublicKey(
      req.user!.id,
      req.user!.sessionId,
      req.body.publicKey,
    );
    res.json({ success: true, message: 'Device E2EE public key registered' });
  } catch (err) {
    next(err);
  }
}

export function googleOAuthStart(_req: Request, res: Response): void {
  if (!env.googleOAuthEnabled) {
    res.status(501).json({
      success: false,
      error: {
        code: 'OAUTH_NOT_CONFIGURED',
        message: 'Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
      },
    });
    return;
  }

  const state = crypto.randomBytes(24).toString('hex');
  res.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.isProduction,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
    path: '/api/v1/auth/google',
  });

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function googleOAuthCallback(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!env.googleOAuthEnabled) {
      throw new BadRequestError('Google OAuth is not configured');
    }

    const { code, state } = req.query as { code?: string; state?: string };
    const storedState = req.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;
    res.clearCookie(OAUTH_STATE_COOKIE, { path: '/api/v1/auth/google' });

    if (!code || !state || !storedState || state !== storedState) {
      throw new UnauthorizedError('Invalid Google OAuth state');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      throw new UnauthorizedError('Failed to exchange Google OAuth code');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new UnauthorizedError('Google OAuth did not return an access token');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!profileRes.ok) {
      throw new UnauthorizedError('Failed to fetch Google user profile');
    }

    const googleProfile = (await profileRes.json()) as {
      sub: string;
      email: string;
      name: string;
      picture?: string;
      email_verified?: boolean;
    };

    const result = await authService.handleGoogleOAuthUser(googleProfile, getRequestContext(req));
    setRefreshCookie(res, result.refreshToken, result.expiresAt);
    res.redirect(`${env.FRONTEND_URL}/dashboard`);
  } catch (err) {
    next(err);
  }
}
