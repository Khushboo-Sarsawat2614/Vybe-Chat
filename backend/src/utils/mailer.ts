import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from './logger';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendVerificationEmail(to: string, rawToken: string): Promise<void> {
  const verifyUrl = `${env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const mailer = getTransporter();

  if (!mailer) {
    logger.info(
      { component: 'mailer', to, verifyUrl: env.isProduction ? '[REDACTED]' : verifyUrl },
      'SMTP not configured; email verification link generated',
    );
    return;
  }

  await mailer.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Verify your VYBE account',
    html: `
      <div style="font-family:Inter,sans-serif;background:#090913;color:#f8fafc;padding:32px;border-radius:16px">
        <h2 style="color:#a78bfa;margin:0 0 12px">Welcome to VYBE</h2>
        <p style="color:#cbd5e1;line-height:1.6">Activate your digital identity by verifying your email address.</p>
        <a href="${verifyUrl}" style="display:inline-block;margin-top:16px;padding:12px 24px;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;text-decoration:none;border-radius:10px;font-weight:600">
          Verify Email
        </a>
        <p style="margin-top:20px;font-size:12px;color:#64748b">This link expires in 24 hours.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, rawToken: string): Promise<void> {
  const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const mailer = getTransporter();

  if (!mailer) {
    logger.info(
      { component: 'mailer', to, resetUrl: env.isProduction ? '[REDACTED]' : resetUrl },
      'SMTP not configured; password reset link generated',
    );
    return;
  }

  await mailer.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Reset your VYBE password',
    html: `
      <div style="font-family:Inter,sans-serif;background:#090913;color:#f8fafc;padding:32px;border-radius:16px">
        <h2 style="color:#38bdf8;margin:0 0 12px">Reset your VYBE password</h2>
        <p style="color:#cbd5e1;line-height:1.6">Use the button below to choose a new password. If you did not request this, you can safely ignore this message.</p>
        <a href="${resetUrl}" style="display:inline-block;margin-top:16px;padding:12px 24px;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;text-decoration:none;border-radius:10px;font-weight:600">
          Reset Password
        </a>
        <p style="margin-top:20px;font-size:12px;color:#64748b">This link expires in 30 minutes.</p>
      </div>
    `,
  });
}
