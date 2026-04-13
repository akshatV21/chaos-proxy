#!/usr/bin/env node
import { CommandFactory } from 'nest-commander';
import { AppModule } from './app.module';
import { CustomLoggerService } from './logger/logger.service';

async function bootstrap() {
  // Replace the global NestJS logger with our custom CLI logger
  await CommandFactory.run(AppModule, {
    logger: new CustomLoggerService(),
  });
}

bootstrap();
