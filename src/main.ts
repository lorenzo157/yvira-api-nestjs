import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ForbiddenException, ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { json } from 'express';
import * as cookieParser from 'cookie-parser';
import { AuthService } from './auth/auth.service';
import { treeBodyParser } from './tree/tree-body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('HTTP');

  app.use(cookieParser());

  // Log every request: method, URL, user, and response time
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.method === 'OPTIONS') return;
      const duration = Date.now() - start;
      const userId = req.user?.idUser ?? 'anonymous';
      logger.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms - user: ${userId}`);
    });
    next();
  });

  const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3001').split(',');

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Swagger)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new ForbiddenException(`CORS: origin ${origin} not allowed`));
      }
    },
    methods: 'GET,POST,PUT,PATCH,DELETE',
    allowedHeaders: 'Content-Type, Authorization, ngrok-skip-browser-warning',
    credentials: true,
  });

  // whitelist: fields not declared in the DTO are dropped (e.g. an id that would overwrite another record)
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('Wooded Project')
    .setDescription('API description')
    .setVersion('1.0')
    .addTag('cats')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  app.use(treeBodyParser(app.get(AuthService)));
  app.use(json({ limit: '1mb' }));

  await app.listen(3000);
}
bootstrap();
