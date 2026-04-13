import { Injectable, LoggerService } from '@nestjs/common';
import * as chalk from 'chalk';

@Injectable()
export class CustomLoggerService implements LoggerService {
  private readonly methodColors: Record<string, (text: string) => string> = {
    GET: chalk.blue,
    POST: chalk.green,
    PUT: chalk.yellow,
    DELETE: chalk.red,
    PATCH: chalk.magenta,
  };

  private getTimestamp(): string {
    return chalk.gray(
      new Date().toLocaleTimeString('en-GB', { hour12: false }) +
        '.' +
        String(new Date().getMilliseconds()).padStart(3, '0'),
    );
  }

  private formatMethod(method: string): string {
    const colorizer = this.methodColors[method.toUpperCase()] || chalk.white;
    return colorizer(method.toUpperCase().padEnd(5));
  }

  log(message: any, context?: string): void {
    console.log(
      `${this.getTimestamp()} ${chalk.white('[LOG]')} ${context ? chalk.cyan(context) + ' ' : ''}${message}`,
    );
  }

  error(message: any, stack?: string, context?: string): void {
    console.error(
      `${this.getTimestamp()} ${chalk.red('[ERR]')} ${context ? chalk.cyan(context) + ' ' : ''}${message}`,
    );
    if (stack) console.error(chalk.red(stack));
  }

  warn(message: any, context?: string): void {
    console.warn(
      `${this.getTimestamp()} ${chalk.yellow('[WRN]')} ${context ? chalk.cyan(context) + ' ' : ''}${message}`,
    );
  }

  debug(message: any, context?: string): void {
    console.log(
      `${this.getTimestamp()} ${chalk.magenta('[DBG]')} ${context ? chalk.cyan(context) + ' ' : ''}${message}`,
    );
  }

  verbose(message: any, context?: string): void {
    console.log(
      `${this.getTimestamp()} ${chalk.gray('[VRB]')} ${context ? chalk.cyan(context) + ' ' : ''}${message}`,
    );
  }

  logPass(method: string, path: string, latency: number): void {
    const tag = chalk.green('🟢 [PASS] ');
    console.log(
      `${this.getTimestamp()} ${tag} ${this.formatMethod(method)} ${path} ${chalk.gray(`(Proxied in ${latency}ms)`)}`,
    );
  }

  logDelay(
    method: string,
    path: string,
    addedLatency: number,
    totalLatency: number,
  ): void {
    const tag = chalk.yellow('🟡 [DELAY]');
    console.log(
      `${this.getTimestamp()} ${tag} ${this.formatMethod(method)} ${path} ${chalk.yellow(`(Added ${addedLatency}ms, Total: ${totalLatency}ms)`)}`,
    );
  }

  logChaos(method: string, path: string, statusCode: number): void {
    const tag = chalk.red('🔴 [CHAOS]');
    console.log(
      `${this.getTimestamp()} ${tag} ${this.formatMethod(method)} ${path} ${chalk.red(`(Intercepted: Swapped to ${statusCode})`)}`,
    );
  }

  logDrop(method: string, path: string): void {
    const tag = chalk.bold.red('❌ [DROP] ');
    console.log(
      `${this.getTimestamp()} ${tag} ${this.formatMethod(method)} ${path} ${chalk.bold.red('(Connection Dropped)')}`,
    );
  }
}
