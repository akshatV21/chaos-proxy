import { Injectable } from '@nestjs/common';
import * as http from 'http';
import * as httpProxy from 'http-proxy';
import { CustomLoggerService } from '../logger/logger.service';
import * as chalk from 'chalk';
import boxen from 'boxen';
import { performance } from 'perf_hooks';
import { ChaosConfig, RouteConfig } from '../config/config.schema';
import { pathToRegexp } from 'path-to-regexp';

interface DelayConfig {
  min: number;
  max: number;
}

interface ActiveChaosConfig {
  delay?: DelayConfig;
  failure: {
    rate: number;
    codes: number[];
  };
}

@Injectable()
export class ProxyService {
  private proxy = httpProxy.createProxyServer({});
  private server: http.Server;
  private fullConfig?: ChaosConfig;

  constructor(private readonly logger: CustomLoggerService) {
    this.setupProxyEvents();
  }

  private setupProxyEvents(): void {
    this.proxy.on('proxyRes', (proxyRes, req, res) => {
      const startTime = (req as any).startTime;
      const addedDelay = (req as any).addedDelay || 0;
      const totalLatency = startTime
        ? Math.round(performance.now() - startTime)
        : 0;

      const method = req.method || 'UNKNOWN';
      const path = req.url || '/';

      if (addedDelay > 0) {
        this.logger.logDelay(method, path, addedDelay, totalLatency);
      } else {
        this.logger.logPass(method, path, totalLatency);
      }
    });

    this.proxy.on('error', (err, req, res) => {
      const method = req.method || 'UNKNOWN';
      const path = req.url || '/';

      this.logger.error(`Proxy Error for ${method} ${path}: ${err.message}`);

      const response = res as http.ServerResponse;
      if (response && !response.headersSent) {
        response.writeHead(502, { 'Content-Type': 'text/plain' });
        response.end('502 Bad Gateway: Target connection refused or failed');
      }
    });
  }

  private getRandomDelay(config: DelayConfig): number {
    return (
      Math.floor(Math.random() * (config.max - config.min + 1)) + config.min
    );
  }

  private parseDelay(
    delay: string | number | undefined,
  ): DelayConfig | undefined {
    if (delay === undefined) return undefined;
    if (typeof delay === 'number') return { min: delay, max: delay };

    const parts = delay.split('-');
    if (parts.length === 1) {
      const val = parseInt(parts[0], 10);
      return isNaN(val) ? undefined : { min: val, max: val };
    }
    if (parts.length === 2) {
      const min = parseInt(parts[0], 10);
      const max = parseInt(parts[1], 10);
      return isNaN(min) || isNaN(max) ? undefined : { min, max };
    }
    return undefined;
  }

  private resolveActiveConfig(req: http.IncomingMessage): ActiveChaosConfig {
    const { global, routes } = this.fullConfig!;
    const method = req.method || 'GET';
    const url = req.url || '/';

    let activeDelay = this.parseDelay(global?.delay);
    let activeFailure = { ...global?.failure! };

    if (routes) {
      const matchingRoute = routes.find((route) => {
        const { regexp } = pathToRegexp(route.path);
        const pathMatches = regexp.test(url);
        const methodMatches =
          !route.method || route.method.toUpperCase() === method.toUpperCase();
        return pathMatches && methodMatches;
      });

      if (matchingRoute) {
        if (matchingRoute.delay !== undefined) {
          activeDelay = this.parseDelay(matchingRoute.delay);
        }
        if (matchingRoute.failure) {
          activeFailure = {
            rate: matchingRoute.failure.rate ?? activeFailure.rate,
            codes: matchingRoute.failure.codes ?? activeFailure.codes,
          };
        }
      }
    }

    return {
      delay: activeDelay,
      failure: activeFailure,
    };
  }

  async start(config: ChaosConfig): Promise<void> {
    this.fullConfig = config;
    const { server } = config;

    this.server = http.createServer(async (req, res) => {
      const method = req.method || 'UNKNOWN';
      const path = req.url || '/';
      (req as any).startTime = performance.now();

      const activeConfig = this.resolveActiveConfig(req);

      // 1. Error Injection (Short-Circuit)
      if (activeConfig.failure && activeConfig.failure.rate > 0) {
        if (Math.random() < activeConfig.failure.rate) {
          const codes = activeConfig.failure.codes;
          const statusCode =
            codes && codes.length > 0
              ? codes[Math.floor(Math.random() * codes.length)]
              : 500;

          this.logger.logChaos(method, path, statusCode);

          res.writeHead(statusCode, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: 'ChaosProxy Intercept',
              statusCode,
              timestamp: new Date().toISOString(),
            }),
          );
          return;
        }
      }

      // 2. Latency Jitter
      if (activeConfig.delay) {
        const delay = this.getRandomDelay(activeConfig.delay);
        (req as any).addedDelay = delay;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      // 3. Proxy Pass-through
      this.proxy.web(req, res, { target: server.target });
    });

    return new Promise((resolve, reject) => {
      this.server.listen(server.port, () => {
        this.printBanner(server.port, server.target);
        resolve();
      });

      this.server.on('error', (err) => {
        this.logger.error(
          `Server failed to start on port ${server.port}: ${err.message}`,
        );
        reject(err);
      });
    });
  }

  private printBanner(port: number, target: string): void {
    const globalDelay = this.parseDelay(this.fullConfig?.global?.delay);
    const delayText = globalDelay
      ? `${chalk.yellow(`${globalDelay.min}-${globalDelay.max}ms`)}`
      : chalk.green('None');

    const failRate = this.fullConfig?.global?.failure?.rate || 0;
    const failureText =
      failRate > 0
        ? `${chalk.red(`${(failRate * 100).toFixed(0)}%`)}`
        : chalk.green('0%');

    const content = `
${chalk.bold.white('ChaosProxy is now active')}
${chalk.gray('Listening on:')} ${chalk.cyan(`http://localhost:${port}`)}
${chalk.gray('Targeting:')} ${chalk.green(target)}
${chalk.gray('Global Latency:')} ${delayText}
${chalk.gray('Global Failure:')} ${failureText}
${chalk.gray('Status:')} ${globalDelay || failRate > 0 ? chalk.yellow('Chaos Mode') : chalk.green('Pass-through mode')}
    `;

    console.log(
      '\n' +
        boxen(content, {
          padding: 1,
          margin: 1,
          borderStyle: 'round',
          borderColor: 'cyan',
        }) +
        '\n',
    );
  }
}
