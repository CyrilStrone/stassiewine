import nodemailer from 'nodemailer';
import type { AppEnv } from './env';

export interface Mailer {
  configured: boolean;
  send(to: string, subject: string, html: string, text: string): Promise<boolean>;
}

export function createMailer(env: AppEnv): Mailer {
  const { smtp } = env;
  if (!smtp.host) {
    return {
      configured: false,
      async send() {
        return false;
      },
    };
  }
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
  });
  return {
    configured: true,
    async send(to, subject, html, text) {
      await transport.sendMail({ from: smtp.from, to, subject, html, text });
      return true;
    },
  };
}
