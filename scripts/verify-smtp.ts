import { loadEnvConfig } from '@next/env';
import nodemailer from 'nodemailer';

loadEnvConfig(process.cwd());

async function main() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error('SMTP_HOST, SMTP_USER and SMTP_PASS must be set in .env');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.verify();
  console.log(JSON.stringify({ smtp: 'ok', host, port, user }));
}

main().catch((error) => {
  console.error('[verify-smtp] failed:', error.message);
  process.exitCode = 1;
});
