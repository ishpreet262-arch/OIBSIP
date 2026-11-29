import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (cachedTransporter) return cachedTransporter;

  if (env.emailUser && env.emailPass) {
    cachedTransporter = nodemailer.createTransport({
      host: env.emailHost || 'smtp.gmail.com',
      port: env.emailPort,
      secure: env.emailPort === 465,
      auth: {
        user: env.emailUser,
        pass: env.emailPass,
      },
    });
  } else {
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return cachedTransporter;
}

export async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ status: 'sent' | 'logged_preview' | 'failed'; previewUrl?: string }> {
  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: env.emailUser ? `"Fornace Artisan Pizza" <${env.emailUser}>` : '"Fornace Artisan Pizza" <no-reply@fornacepizza.com>',
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    const isLiveSmtp = Boolean(env.emailUser && env.emailPass);
    if (!isLiveSmtp) {
      console.log(`[Email Preview] To: ${params.to} | Subject: ${params.subject}\n${params.text}`);
      return { status: 'logged_preview' };
    }
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    return { status: 'sent', previewUrl };
  } catch (err) {
    console.error('[Email] Dispatch error:', err);
    return { status: 'failed' };
  }
}

export async function sendVerificationEmail(to: string, fullName: string, verifyUrl: string) {
  return sendMail({
    to,
    subject: 'Verify your Fornace Artisan Pizza account',
    text: `Welcome to Fornace, ${fullName}!\n\nVerify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1C1917;">
        <h2 style="margin: 0 0 12px;">Welcome to Fornace, ${fullName}</h2>
        <p style="line-height: 1.6;">Confirm your email address to activate your account and track orders in real time.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background: #C83222; color: #FFFFFF; padding: 12px 20px; text-decoration: none; border-radius: 8px; font-weight: 600;">Verify Email Address</a>
        </p>
        <p style="font-size: 13px; color: #78716C;">This link expires in 24 hours.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, fullName: string, resetUrl: string) {
  return sendMail({
    to,
    subject: 'Reset your Fornace password',
    text: `Hello ${fullName},\n\nReset your password using the link below (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this message.`,
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1C1917;">
        <h2 style="margin: 0 0 12px;">Password Reset Request</h2>
        <p style="line-height: 1.6;">Hello ${fullName}, click below to choose a new password. This link expires in 30 minutes.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #1C1917; color: #FFFFFF; padding: 12px 20px; text-decoration: none; border-radius: 8px; font-weight: 600;">Reset Password</a>
        </p>
        <p style="font-size: 13px; color: #78716C;">If you did not request a reset, ignore this email.</p>
      </div>
    `,
  });
}

export async function sendLowStockAlertEmail(
  recipient: string,
  items: Array<{ name: string; category: string; stockQuantity: number; minThreshold: number; unit: string }>
) {
  const rowsText = items
    .map((i) => `- ${i.name} (${i.category}): ${i.stockQuantity} ${i.unit} remaining (threshold: ${i.minThreshold})`)
    .join('\n');

  const rowsHtml = items
    .map(
      (i) =>
        `<tr>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E7E5E4;">${i.name}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E7E5E4; text-transform: capitalize;">${i.category}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E7E5E4; font-weight: 600; color: #B91C1C;">${i.stockQuantity} ${i.unit}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E7E5E4;">${i.minThreshold} ${i.unit}</td>
        </tr>`
    )
    .join('');

  return sendMail({
    to: recipient,
    subject: `[Inventory Alert] ${items.length} ingredient(s) below minimum stock threshold`,
    text: `Low-stock ingredients detected in Fornace kitchen:\n\n${rowsText}\n\nPlease restock via the Admin Inventory dashboard.`,
    html: `
      <div style="font-family: sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; color: #1C1917;">
        <h2 style="margin: 0 0 8px; color: #B91C1C;">Kitchen Low-Stock Alert</h2>
        <p style="line-height: 1.5; color: #57534E;">The following ingredients have fallen at or below their configured minimum thresholds:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <thead>
            <tr style="background: #F5F2EC; text-align: left;">
              <th style="padding: 8px 12px;">Ingredient</th>
              <th style="padding: 8px 12px;">Category</th>
              <th style="padding: 8px 12px;">Available</th>
              <th style="padding: 8px 12px;">Threshold</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `,
  });
}
