import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import 'dotenv/config';
import { SeedService } from './modules/seed/seed.service';
import cookieParser from 'cookie-parser';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalFilters(new AllExceptionsFilter());

  app.use(cookieParser());

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true, // strip unknown properties
    forbidNonWhitelisted: true, // throw error if extra properties
    transform: true, // automatically transform payloads to DTO instances
    transformOptions: { enableImplicitConversion: true },
  }));

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const allowedOrigins = frontendUrl.split(',').map((url) => url.trim());

  app.enableCors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true, // This allows cookie/auth header from frontend
  });

  const config = new DocumentBuilder()
    .setTitle('Baytul Mutun Wal Manzumaat API')
    .setDescription('Backend API for the Islamic learning platform')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  if (process.env.ENABLE_AUTO_SEED === 'true') {
    const seedService = app.get(SeedService);
    await seedService.seedAdmin();
  }

  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
