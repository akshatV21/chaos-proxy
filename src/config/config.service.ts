import { Injectable } from '@nestjs/common';
import * as fs from 'fs-extra';
import { ChaosConfigSchema, ChaosConfig } from './config.schema';
import { CustomLoggerService } from '../logger/logger.service';
import * as chalk from 'chalk';

@Injectable()
export class ConfigService {
  constructor(private readonly logger: CustomLoggerService) {}

  async loadConfig(filePath?: string, cliFlags?: any): Promise<ChaosConfig> {
    let fileConfig: any = {};

    if (filePath) {
      try {
        const content = await fs.readFile(filePath, 'utf8');
        fileConfig = JSON.parse(content);
      } catch (err: any) {
        if (err.code === 'ENOENT') {
          this.logger.error(`Configuration file not found at: ${filePath}`);
        } else if (err instanceof SyntaxError) {
          this.logger.error(
            `Malformed JSON in configuration file: ${err.message}`,
          );
        } else {
          this.logger.error(`Error reading configuration file: ${err.message}`);
        }
        process.exit(1);
      }
    }

    // Merge CLI flags with file config
    // Precedence: CLI Flags > File Config > Defaults
    const mergedConfig = {
      server: {
        port: cliFlags?.port || fileConfig.server?.port,
        target: cliFlags?.target || fileConfig.server?.target,
      },
      global: {
        delay: cliFlags?.delay || fileConfig.global?.delay,
        failure: cliFlags?.failure || fileConfig.global?.failure,
      },
    };

    const result = ChaosConfigSchema.safeParse(mergedConfig);

    if (!result.success) {
      this.handleValidationError(result.error);
      process.exit(1);
    }

    return result.data;
  }

  private handleValidationError(error: any): void {
    this.logger.error(chalk.bold('Configuration Validation Failed:'));
    error.issues.forEach((issue: any) => {
      const path = issue.path.join('.');
      this.logger.error(
        `${chalk.red('✖')} ${chalk.white(path)}: ${issue.message}`,
      );
    });
    console.log(
      `\n${chalk.gray('Tip: Ensure your .chaosrc.json follows the required schema.')}`,
    );
  }
}
