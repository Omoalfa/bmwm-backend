import * as nodemailer from 'nodemailer';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailService {
  private transporter;

  constructor(private config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: config.get('MAIL_HOST'),
      port: Number(config.get('MAIL_PORT')),
      secure: false,
      auth: {
        user: config.get('MAIL_USER'),
        pass: config.get('MAIL_PASS'),
      },
    });
  }

  async send(to: string, subject: string, html: string) {
    await this.transporter.sendMail({
      from: this.config.get('MAIL_FROM'),
      to,
      subject,
      html,
    });
  }
}
