import nodemailer from 'nodemailer';

/**
 * Transactional email via SMTP (Gmail App Password).
 * Credentials come from .env — never hard-code them. If SMTP is not
 * configured, sending is skipped so approvals still go through.
 */

let transporter: nodemailer.Transporter | null = null;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter(): nodemailer.Transporter | null {
  if (!isEmailConfigured()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

const shell = (content: string) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0c1f13">
    <h1 style="font-size:22px;margin:0 0 16px">e-ben<span style="color:#16a34a">TAU</span></h1>
    ${content}
    <hr style="border:none;border-top:1px solid #bbf7d0;margin:24px 0" />
    <p style="font-size:11px;color:#4b7a5e">Tarlac Agricultural University · e-benTAU</p>
  </div>
`;

export async function sendApprovalEmail(to: string, fullName: string): Promise<boolean> {
  const mailer = getTransporter();
  if (!mailer) {
    console.warn('[email] SMTP not configured — approval email skipped');
    return false;
  }
  const loginUrl = `${process.env.APP_URL || 'http://localhost:3000'}/login`;
  await mailer.sendMail({
    from: process.env.EMAIL_FROM || 'e-benTAU <noreply@ebentau.local>',
    to,
    subject: 'Your e-benTAU account has been approved',
    html: shell(`
      <p>Hi ${fullName},</p>
      <p>Good news — your e-benTAU registration has been reviewed and <strong>approved</strong> by a campus administrator.</p>
      <p>You can now sign in and access the marketplace, needs board, tutoring, events, and safe meetup spots.</p>
      <p style="margin:24px 0">
        <a href="${loginUrl}" style="background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Sign in to e-benTAU</a>
      </p>
      <p style="font-size:12px;color:#4b7a5e">If you did not request this, you can ignore this email.</p>
    `),
  });
  return true;
}

export async function sendRejectionEmail(
  to: string,
  fullName: string,
  reason?: string
): Promise<boolean> {
  const mailer = getTransporter();
  if (!mailer) return false;
  await mailer.sendMail({
    from: process.env.EMAIL_FROM || 'e-benTAU <noreply@ebentau.local>',
    to,
    subject: 'Update on your e-benTAU registration',
    html: shell(`
      <p>Hi ${fullName},</p>
      <p>Your e-benTAU registration was <strong>not approved</strong> at this time.</p>
      <p><strong>Reason:</strong> ${reason || 'No reason provided'}</p>
      <p>If you believe this is a mistake, please contact the e-benTAU administrators.</p>
    `),
  });
  return true;
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  token: string
): Promise<boolean> {
  const mailer = getTransporter();
  if (!mailer) return false;

  const verifyUrl = `${process.env.APP_URL || 'http://localhost:3000'}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(to)}`;

  await mailer.sendMail({
    from: process.env.EMAIL_FROM || 'e-benTAU <noreply@ebentau.local>',
    to,
    subject: 'Verify your e-benTAU email address',
    html: shell(`
      <p>Hi ${fullName},</p>
      <p>Thanks for registering on e-benTAU. Please verify your email address to continue.</p>
      <p style="margin:24px 0">
        <a href="${verifyUrl}" style="background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Verify my email</a>
      </p>
      <p style="font-size:12px;color:#4b7a5e">This link expires in 24 hours. If you did not register, you can ignore this email.</p>
    `),
  });
  return true;
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  token: string
): Promise<boolean> {
  const mailer = getTransporter();
  if (!mailer) return false;

  const resetUrl = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(to)}`;

  await mailer.sendMail({
    from: process.env.EMAIL_FROM || 'e-benTAU <noreply@ebentau.local>',
    to,
    subject: 'Reset your e-benTAU password',
    html: shell(`
      <p>Hi ${fullName},</p>
      <p>We received a request to reset your e-benTAU password.</p>
      <p style="margin:24px 0">
        <a href="${resetUrl}" style="background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Reset my password</a>
      </p>
      <p style="font-size:12px;color:#4b7a5e">This link expires in 1 hour. If you did not request it, you can ignore this email.</p>
    `),
  });
  return true;
}
