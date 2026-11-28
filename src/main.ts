import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp, shouldEnableSwagger } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const port = process.env.PORT ?? '3001';
  await app.listen(port);
  Logger.log(`Listening on http://localhost:${port}/api/v1`);
  if (shouldEnableSwagger()) {
    Logger.log(`Swagger UI http://localhost:${port}/api/docs`);
  }
}

void bootstrap();