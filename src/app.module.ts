import { Module } from '@nestjs/common';
import { StartCommand } from './cli/start.command';
import { LoggerModule } from './logger/logger.module';
import { ProxyModule } from './proxy/proxy.module';
import { ConfigModule } from './config/config.module';

@Module({
  imports: [LoggerModule, ProxyModule, ConfigModule],
  providers: [StartCommand],
})
export class AppModule {}
