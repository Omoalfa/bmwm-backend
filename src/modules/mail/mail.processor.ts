import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { MAIL_QUEUE } from './mail.queue';
import { MailService } from './mail.service';
import { ConfigService } from '@nestjs/config';
import { MailTemplateService } from './mail-templates.service';

@Processor(MAIL_QUEUE)
export class MailProcessor extends WorkerHost {
  constructor(
    private mailService: MailService,
    private templateService: MailTemplateService,
    private config: ConfigService,
  ) {
    super();
  }

  async process(job: Job) {
    const { type, payload } = job.data;
    console.log(`Processing job ${job.id} of type ${type}`);

    console.log('Type valid: ', type === 'VERIFY_EMAIL');

    if (type == 'VERIFY_EMAIL') {
      try {
        console.log('Preparing verification email for:', payload.email);
        const html = this.templateService.render('verify-email', {
          name: payload.name,
          verifyUrl: `${this.config.get('APP_URL')}/verify-email?token=${payload.token}`,
          otp: payload.otp,
        });

        console.log(`Sending verification email to ${payload.email}`);

        await this.mailService.send(
          payload.email,
          'Verify your email',
          html,
        );
      } catch (error) {
        console.error('Error sending verification email:', error);
        throw error;
      }
    } else if (type === 'RESET_PASSWORD') {
      try {
        console.log('Preparing reset password email for:', payload.email);
        const html = this.templateService.render('reset-password', {
          name: payload.name,
          otp: payload.otp,
          resetUrl: `${this.config.get('APP_URL')}/reset-password?token=${payload.token}`, // Frontend URL
        });

        console.log(`Sending reset password email to ${payload.email}`);

        await this.mailService.send(
          payload.email,
          'Reset your password',
          html,
        );
      } catch (error) {
        console.error('Error sending reset password email:', error);
        throw error;
      }
    } else if (type === 'INSTRUCTOR_VERIFIED') {
      try {
        console.log('Preparing instructor verified email for:', payload.email);
        const html = this.templateService.render('instructor-verified', {
          name: payload.name,
          loginUrl: `${this.config.get('APP_URL')}/login`,
          status: job.data.status,
          reason: payload.reason,
        });

        console.log(`Sending instructor verified email to ${payload.email}`);

        await this.mailService.send(
          payload.email,
          job.data.status === 'APPROVED' ? 'Your Instructor Account is Approved' : 'Update on your Instructor Application',
          html,
        );
      } catch (error) {
        console.error('Error sending instructor verified email:', error);
        throw error;
      }
    } else if (type === 'INSTRUCTOR_WELCOME') {
      try {
        console.log('Preparing instructor welcome email for:', payload.email);
        const html = this.templateService.render('instructor-welcome', {
          name: payload.name,
          email: payload.email,
          password: payload.password,
          loginUrl: `${this.config.get('APP_URL')}/login?next=/instructor`,
        });

        console.log(`Sending instructor welcome email to ${payload.email}`);

        await this.mailService.send(
          payload.email,
          'Welcome to Baytul Mutun - Your Instructor Account',
          html,
        );
      } catch (error) {
        console.error('Error sending instructor welcome email:', error);
        throw error;
      }
    }
  }
}
