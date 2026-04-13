import { Command, CommandRunner, Option } from 'nest-commander';
import { CustomLoggerService } from '../logger/logger.service';
import { ProxyService } from '../proxy/proxy.service';
import { ConfigService } from '../config/config.service';

@Command({
  name: 'start',
  description: 'Start the ChaosProxy server',
})
export class StartCommand extends CommandRunner {
  private configPath?: string;
  private target?: string;
  private port?: string;
  private delay?: string;

  constructor(
    private readonly logger: CustomLoggerService,
    private readonly proxyService: ProxyService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async run(passedParams: string[], options?: any): Promise<void> {
    const cliFlags = {
      target: this.target,
      port: this.port ? parseInt(this.port, 10) : undefined,
      delay: this.delay,
    };

    const finalConfig = await this.configService.loadConfig(
      this.configPath,
      cliFlags,
    );

    try {
      await this.proxyService.start(finalConfig);
    } catch (err) {
      this.logger.error(`Failed to start proxy: ${err.message}`);
      process.exit(1);
    }
  }

  @Option({
    flags: '-c, --config <path>',
    description: 'Path to the JSON configuration file',
  })
  parseConfig(path: string): void {
    this.configPath = path;
  }

  @Option({
    flags: '-t, --target <url>',
    description: 'The destination backend URL',
  })
  parseTarget(url: string): void {
    this.target = url;
  }

  @Option({
    flags: '-p, --port <port>',
    description: 'The local port to listen on',
  })
  parsePort(port: string): void {
    this.port = port;
  }

  @Option({
    flags: '-d, --delay <range>',
    description: 'Artificial latency range (e.g. 500 or 150-500)',
  })
  parseDelay(range: string): void {
    this.delay = range;
  }
}
