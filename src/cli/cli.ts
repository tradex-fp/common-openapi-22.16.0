#!/usr/bin/env node

/**
 * CLI interface for OpenAPI generator
 */

import 'reflect-metadata';
import { OpenApiGeneratorV2 } from '../generators/OpenApiGeneratorV2';
import { OpenApiGeneratorConfig } from '../interfaces/EndpointConfig';
import { configureLogger, logger } from 'common-model';
import * as fs from 'fs';
import * as path from 'path';
import { TypeScriptProjectAnalyzer } from '../analyzers/TypeScriptProjectAnalyzer';

interface CliOptions {
  config?: string;
  output?: string;
  requestHandler?: string;
  projectPath?: string;
  help?: boolean;
  version?: boolean;
}

class OpenApiCli {
  private options: CliOptions = {};

  constructor() {
    this.parseArguments();
  }

  /**
   * Parse command line arguments
   */
  private parseArguments(): void {
    const args = process.argv.slice(2);
    
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      
      switch (arg) {
        case '--config':
        case '-c':
          this.options.config = args[++i];
          break;
        case '--output':
        case '-o':
          this.options.output = args[++i];
          break;
        case '--request-handler':
        case '-r':
          this.options.requestHandler = args[++i];
          break;
        case '--project-path':
        case '-p':
          this.options.projectPath = args[++i];
          break;
        case '--help':
        case '-h':
          this.options.help = true;
          break;
        case '--version':
        case '-v':
          this.options.version = true;
          break;
        default:
          if (arg.startsWith('-')) {
            console.error(`Unknown option: ${arg}`);
            this.showHelp();
            process.exit(1);
          }
          break;
      }
    }
  }

  /**
   * Show help information
   */
  private showHelp(): void {
    console.log(`
OpenAPI Generator CLI

Usage: generate-openapi [options]

Options:
  -c, --config <file>        Configuration file path (JSON)
  -o, --output <file>        Output file path (default: openapi.json)
  -r, --request-handler <file> RequestHandler.ts file path (required)
  -p, --project-path <path>  Project root path (optional, defaults to RequestHandler directory)
  -h, --help                Show this help message
  -v, --version             Show version information

Examples:
  generate-openapi --request-handler ./src/RequestHandler.ts --output openapi.json
  generate-openapi --request-handler ./src/RequestHandler.ts --output openapi.json --project-path ./src
  generate-openapi --request-handler ./src/RequestHandler.ts --output openapi.json --config config.json
`);
  }

  /**
   * Show version information
   */
  private showVersion(): void {
    const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));
    console.log(`OpenAPI Generator v${packageJson.version}`);
  }

  /**
   * Load configuration from file
   */
  private loadConfig(configPath: string): OpenApiGeneratorConfig {
    try {
      const configContent = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(configContent);
    } catch (error) {
      logger.error(`Failed to load configuration from ${configPath}:`, error);
      throw new Error(`Configuration file not found or invalid: ${configPath}`);
    }
  }




  /**
   * Run the CLI
   */
  async run(): Promise<void> {
    try {
      if (this.options.help) {
        this.showHelp();
        return;
      }

      if (this.options.version) {
        this.showVersion();
        return;
      }

      // Configure logger
      configureLogger({
        appenders: {
          console: { type: 'console' }
        },
        categories: {
          default: { appenders: ['console'], level: 'info' }
        }
      });

      // Use V2 TypeScript Compiler API approach
      await this.runV2();

    } catch (error) {
      console.error('❌ Failed to generate OpenAPI specification:', error);
      process.exit(1);
    }
  }

  /**
   * Run V2 TypeScript Compiler API approach
   */
  private async runV2(): Promise<void> {
    console.log('🚀 [CLI] Using V2 TypeScript Compiler API approach');
    
    if (!this.options.requestHandler) {
      throw new Error('RequestHandler file is required for V2 approach. Use --request-handler option.');
    }

    // Load configuration (optional)
    let config: OpenApiGeneratorConfig = {};
    if (this.options.config) {
      config = this.loadConfig(this.options.config);
    }

    // Determine project path
    const projectPath = this.options.projectPath || path.dirname(path.resolve(this.options.requestHandler));
    
    // Create V2 generator
    const generator = new OpenApiGeneratorV2(projectPath, config);

    // Generate OpenAPI specification
    const outputPath = this.options.output || 'openapi.json';
    await generator.generateAndSave(this.options.requestHandler, outputPath);

    console.log(`✅ OpenAPI specification generated successfully: ${outputPath}`);
  }

}

// Run CLI if this file is executed directly
if (require.main === module) {
  const cli = new OpenApiCli();
  cli.run().catch(error => {
    console.error('CLI execution failed:', error);
    process.exit(1);
  });
}

export { OpenApiCli };
