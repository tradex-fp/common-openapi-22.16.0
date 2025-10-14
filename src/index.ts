/**
 * Common OpenAPI Generator Library
 * 
 * A TypeScript library for generating OpenAPI 3.0 specifications from endpoint definitions
 * with support for OAuth2 security schemes, scope management, and customizable generation.
 */

export { OpenApiGeneratorV2 } from './generators/OpenApiGeneratorV2';
export { OpenApiCli } from './cli/cli';

// Export interfaces
export * from './interfaces/OpenApiSpec';
export * from './interfaces/EndpointConfig';

// Export analyzer
export { TypeScriptProjectAnalyzer } from './analyzers/TypeScriptProjectAnalyzer';

// Re-export common-model for convenience
export { configureLogger, logger } from 'common-model';
