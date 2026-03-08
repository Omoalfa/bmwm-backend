import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';

@Injectable()
export class MailTemplateService {
  render(templateName: string, context: Record<string, any>): string {
    // Load content template
    const templatePath = path.join(
      __dirname,
      'templates',
      `${templateName}.hbs`,
    );
    const contentSource = fs.readFileSync(templatePath, 'utf8');
    const contentTemplate = Handlebars.compile(contentSource);
    const contentHtml = contentTemplate(context);

    // Load base layout
    const layoutPath = path.join(__dirname, 'templates', 'layouts', 'base.hbs');
    const layoutSource = fs.readFileSync(layoutPath, 'utf8');
    const layoutTemplate = Handlebars.compile(layoutSource);

    return layoutTemplate({
      title: context.title || 'Baytul Mutun',
      logoUrl: context.logoUrl || 'https://yourdomain.com/logo.png',
      year: new Date().getFullYear(),
      body: contentHtml,
    });
  }
}
