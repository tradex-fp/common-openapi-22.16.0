/**
 * OpenAPI Generator V2 - Using TypeScript Compiler API
 */

import { OpenApiSpec } from '../interfaces/OpenApiSpec';
import { TypeScriptProjectAnalyzer, ParsedEndpoint } from '../analyzers/TypeScriptProjectAnalyzer';
import { configureLogger, logger } from 'common-model';

export interface OpenApiGeneratorConfig {
  info?: {
    title?: string;
    version?: string;
    description?: string;
    contact?: {
      name?: string;
      email?: string;
      url?: string;
    };
    license?: {
      name: string;
      url?: string;
    };
  };
  servers?: Array<{
    url: string;
    description?: string;
  }>;
  tags?: Array<{
    name: string;
    description?: string;
  }>;
  schemas?: Record<string, any>;
}

export class OpenApiGeneratorV2 {
  private config: Required<OpenApiGeneratorConfig>;
  private analyzer: TypeScriptProjectAnalyzer;

  constructor(projectPath: string, config: OpenApiGeneratorConfig = {}) {
    this.analyzer = new TypeScriptProjectAnalyzer(projectPath);
    this.config = this.normalizeConfig(config);
  }

  /**
   * Generate OpenAPI specification from RequestHandler
   */
  async generateFromRequestHandler(requestHandlerPath: string): Promise<OpenApiSpec> {
    console.log(`🚀 [OpenApiGeneratorV2] Starting OpenAPI generation from RequestHandler...`);
    
    // Parse RequestHandler to extract endpoints
    const endpoints = this.analyzer.parseRequestHandler(requestHandlerPath);
    console.log(`✅ [OpenApiGeneratorV2] Parsed ${endpoints.length} endpoints`);

    // Generate OpenAPI specification
    const spec = this.generateOpenApiSpec(endpoints);
    console.log(`🎉 [OpenApiGeneratorV2] Generated OpenAPI specification with ${Object.keys(spec.paths).length} paths`);
    
    return spec;
  }

  /**
   * Generate and save OpenAPI specification
   */
  async generateAndSave(requestHandlerPath: string, outputPath: string): Promise<void> {
    try {
      logger.info('Generating OpenAPI specification...');
      
      const openApiSpec = await this.generateFromRequestHandler(requestHandlerPath);
      
      // Write to file
      const fs = await import('fs');
      const path = await import('path');
      
      const fullPath = path.resolve(outputPath);
      fs.writeFileSync(fullPath, JSON.stringify(openApiSpec, null, 2));
      
      logger.info(`OpenAPI specification generated successfully: ${fullPath}`);
      logger.info(`Generated ${Object.keys(openApiSpec.paths).length} paths`);
      
    } catch (error) {
      logger.error('Failed to generate OpenAPI specification:', error);
      throw error;
    }
  }

  /**
   * Generate complete OpenAPI specification
   */
  private generateOpenApiSpec(endpoints: ParsedEndpoint[]): OpenApiSpec {
    console.log(`🔧 [OpenApiGeneratorV2] ===== STARTING OPENAPI GENERATION =====`);
    console.log(`🔧 [OpenApiGeneratorV2] Processing ${endpoints.length} endpoints`);
    endpoints.forEach((endpoint, index) => {
      console.log(`🔧 [OpenApiGeneratorV2] Endpoint ${index + 1}: ${endpoint.method.toUpperCase()} ${endpoint.path}`);
      console.log(`🔧 [OpenApiGeneratorV2] Input fields: ${JSON.stringify(endpoint.inputFields, null, 2)}`);
    });
    
    // Group endpoints by path
    const pathGroups = this.groupEndpointsByPath(endpoints);
    console.log(`🔧 [OpenApiGeneratorV2] Grouped into ${Object.keys(pathGroups).length} path groups`);
    
    // Generate paths
    const paths = this.generatePaths(pathGroups);
    console.log(`🔧 [OpenApiGeneratorV2] Generated ${Object.keys(paths).length} paths`);
    
    // Generate components
    const components = this.generateComponents();
    
    // Generate tags
    const tags = this.generateTags(endpoints);

    const spec: OpenApiSpec = {
      openapi: '3.0.0',
      info: {
        title: this.config.info.title!,
        version: this.config.info.version!,
        description: this.config.info.description,
        contact: this.config.info.contact,
        license: this.config.info.license
      },
      servers: this.config.servers,
      paths,
      components,
      tags
    };

    return spec;
  }

  /**
   * Group endpoints by path
   */
  private groupEndpointsByPath(endpoints: ParsedEndpoint[]): Record<string, ParsedEndpoint[]> {
    const pathGroups: Record<string, ParsedEndpoint[]> = {};
    
    endpoints.forEach(endpoint => {
      if (!pathGroups[endpoint.path]) {
        pathGroups[endpoint.path] = [];
      }
      pathGroups[endpoint.path].push(endpoint);
    });
    
    return pathGroups;
  }

  /**
   * Generate paths from grouped endpoints
   */
  private generatePaths(pathGroups: Record<string, ParsedEndpoint[]>): Record<string, any> {
    const paths: Record<string, any> = {};
    
    Object.entries(pathGroups).forEach(([path, pathEndpoints]) => {
      const pathObject: any = {};
      
      pathEndpoints.forEach(endpoint => {
        const operation = this.generateOperation(endpoint);
        pathObject[endpoint.method.toLowerCase()] = operation;
      });
      
      paths[path] = pathObject;
    });
    
    return paths;
  }

  /**
   * Generate operation for endpoint
   */
  private generateOperation(endpoint: ParsedEndpoint): any {
    console.log(`🔧 [OpenApiGeneratorV2] ===== GENERATING OPERATION FOR ENDPOINT =====`);
    console.log(`🔧 [OpenApiGeneratorV2] Endpoint: ${endpoint.method.toUpperCase()} ${endpoint.path}`);
    console.log(`🔧 [OpenApiGeneratorV2] Handler: ${endpoint.handler}`);
    console.log(`🔧 [OpenApiGeneratorV2] Input type: ${endpoint.inputType}`);
    console.log(`🔧 [OpenApiGeneratorV2] Output type: ${endpoint.outputType}`);
    console.log(`🔧 [OpenApiGeneratorV2] Has request body: ${endpoint.hasRequestBody}`);
    console.log(`🔧 [OpenApiGeneratorV2] Full endpoint data: ${JSON.stringify(endpoint, null, 2)}`);
    
    const operation: any = {
      operationId: endpoint.operationId || this.generateOperationId(endpoint.method, endpoint.path),
      summary: endpoint.summary || this.generateSummary(endpoint.method, endpoint.path),
      tags: this.generateTagsForEndpoint(endpoint)
    };

    console.log(`🔧 [OpenApiGeneratorV2] Generated basic operation: ${JSON.stringify(operation, null, 2)}`);

    // Add parameters
    const parameters = this.generateParameters(endpoint);
    if (parameters.length > 0) {
      operation.parameters = parameters;
      console.log(`🔧 [OpenApiGeneratorV2] Added ${parameters.length} parameters to operation`);
    } else {
      console.log(`🔧 [OpenApiGeneratorV2] No parameters to add`);
    }

    // Add request body for non-GET/DELETE methods
    if (endpoint.hasRequestBody) {
      console.log(`🔧 [OpenApiGeneratorV2] Adding request body for ${endpoint.method.toUpperCase()} method`);
      operation.requestBody = this.generateRequestBody(endpoint);
    } else {
      console.log(`🔧 [OpenApiGeneratorV2] Skipping request body for ${endpoint.method.toUpperCase()} method`);
    }

    // Add responses
    operation.responses = this.generateResponses(endpoint);
    console.log(`🔧 [OpenApiGeneratorV2] Added responses to operation`);

    console.log(`🔧 [OpenApiGeneratorV2] Final operation: ${JSON.stringify(operation, null, 2)}`);
    console.log(`🔧 [OpenApiGeneratorV2] ===== END OPERATION GENERATION =====`);
    return operation;
  }

  /**
   * Generate parameters for endpoint
   */
  private generateParameters(endpoint: ParsedEndpoint): any[] {
    console.log(`🔧 [OpenApiGeneratorV2] Generating parameters for ${endpoint.method.toUpperCase()} ${endpoint.path}`);
    console.log(`🔧 [OpenApiGeneratorV2] Input fields: ${JSON.stringify(endpoint.inputFields, null, 2)}`);
    console.log(`🔧 [OpenApiGeneratorV2] Path parameters: ${endpoint.pathParameters.join(', ')}`);
    console.log(`🔧 [OpenApiGeneratorV2] Query parameters: ${endpoint.queryParameters.join(', ')}`);
    
    const parameters: any[] = [];

    // Add path parameters
    console.log(`🔧 [OpenApiGeneratorV2] Adding ${endpoint.pathParameters.length} path parameters`);
    endpoint.pathParameters.forEach(paramName => {
      const param = {
        name: paramName,
        in: 'path',
        required: true,
        schema: { type: 'string' },
        description: `Path parameter: ${paramName}`
      };
      console.log(`🔧 [OpenApiGeneratorV2] Added path parameter: ${JSON.stringify(param)}`);
      parameters.push(param);
    });

    // Add query parameters for GET/DELETE methods
    if (['get', 'delete'].includes(endpoint.method.toLowerCase())) {
      console.log(`🔧 [OpenApiGeneratorV2] Adding ${endpoint.queryParameters.length} query parameters for ${endpoint.method.toUpperCase()} method`);
      endpoint.queryParameters.forEach(paramName => {
        // Find the field definition to get the correct type
        const field = endpoint.inputFields.find(f => f.name === paramName);
        const fieldType = field ? this.mapTypeToOpenApiType(field.type) : 'string';
        const isRequired = field ? !field.optional : false;
        
        console.log(`🔧 [OpenApiGeneratorV2] Processing query parameter: ${paramName}`);
        console.log(`🔧 [OpenApiGeneratorV2] Found field: ${JSON.stringify(field)}`);
        console.log(`🔧 [OpenApiGeneratorV2] Mapped type: ${fieldType}, Required: ${isRequired}`);
        
        const param = {
          name: paramName,
          in: 'query',
          required: isRequired,
          schema: { type: fieldType },
          description: `Query parameter: ${paramName}`
        };
        console.log(`🔧 [OpenApiGeneratorV2] Added query parameter: ${JSON.stringify(param)}`);
        parameters.push(param);
      });
    } else {
      console.log(`🔧 [OpenApiGeneratorV2] Skipping query parameters for ${endpoint.method.toUpperCase()} method`);
    }

    console.log(`🔧 [OpenApiGeneratorV2] Generated ${parameters.length} total parameters`);
    return parameters;
  }

  /**
   * Generate request body for endpoint
   */
  private generateRequestBody(endpoint: ParsedEndpoint): any {
    console.log(`🔧 [OpenApiGeneratorV2] Generating request body for ${endpoint.method.toUpperCase()} ${endpoint.path}`);
    console.log(`🔧 [OpenApiGeneratorV2] All input fields: ${JSON.stringify(endpoint.inputFields, null, 2)}`);
    console.log(`🔧 [OpenApiGeneratorV2] Path parameters to exclude: ${endpoint.pathParameters.join(', ')}`);
    
    // Handle union types first
    if (endpoint.inputUnionTypes && endpoint.inputUnionTypes.length > 0) {
      console.log(`🔗 [OpenApiGeneratorV2] Generating oneOf request body for ${endpoint.inputUnionTypes.length} union types`);
      
      const oneOfSchemas = endpoint.inputUnionTypes.map(unionType => {
        // Filter out path parameters
        const requestBodyFields = unionType.fields.filter(field => 
          !endpoint.pathParameters.includes(field.name)
        );

        const properties: any = {};
        const required: string[] = [];

        requestBodyFields.forEach(field => {
          const mappedType = this.mapTypeToOpenApiType(field.type);
          properties[field.name] = {
            type: mappedType,
            description: `${field.name} field`
          };

          if (!field.optional) {
            required.push(field.name);
          }
        });

        return {
          type: 'object',
          properties,
          required: required.length > 0 ? required : undefined,
          description: `Request type: ${unionType.typeName}`
        };
      });

      return {
        required: true,
        content: {
          'application/json': {
            schema: {
              oneOf: oneOfSchemas,
              description: `Request body for ${endpoint.method.toUpperCase()} ${endpoint.path} (union type)`
            }
          }
        }
      };
    }
    
    // Get input fields that are not path parameters
    const requestBodyFields = endpoint.inputFields.filter(field => 
      !endpoint.pathParameters.includes(field.name)
    );

    console.log(`🔧 [OpenApiGeneratorV2] Request body fields (after filtering out path parameters): ${JSON.stringify(requestBodyFields, null, 2)}`);

    if (requestBodyFields.length === 0) {
      console.log(`🔧 [OpenApiGeneratorV2] No request body fields found, generating empty schema`);
      return {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              description: `Request body for ${endpoint.method.toUpperCase()} ${endpoint.path}`
            }
          }
        }
      };
    }

    // Generate properties schema from input fields
    const properties: any = {};
    const required: string[] = [];

    console.log(`🔧 [OpenApiGeneratorV2] Processing ${requestBodyFields.length} request body fields`);
    requestBodyFields.forEach(field => {
      const mappedType = this.mapTypeToOpenApiType(field.type);
      console.log(`🔧 [OpenApiGeneratorV2] Field: ${field.name}, Type: ${field.type} -> ${mappedType}, Optional: ${field.optional}`);
      
      properties[field.name] = {
        type: mappedType,
        description: `${field.name} field`
      };

      if (!field.optional) {
        required.push(field.name);
        console.log(`🔧 [OpenApiGeneratorV2] Added ${field.name} to required fields`);
      }
    });

    const requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties,
            required: required.length > 0 ? required : undefined,
            description: `Request body for ${endpoint.method.toUpperCase()} ${endpoint.path}`
          }
        }
      }
    };

    console.log(`🔧 [OpenApiGeneratorV2] Generated request body: ${JSON.stringify(requestBody, null, 2)}`);
    return requestBody;
  }

  /**
   * Generate response schema from output fields
   */
  private generateResponseSchema(endpoint: ParsedEndpoint): any {
    // Handle union types first
    if (endpoint.outputUnionTypes && endpoint.outputUnionTypes.length > 0) {
      console.log(`🔗 [OpenApiGeneratorV2] Generating oneOf schema for ${endpoint.outputUnionTypes.length} union types`);
      
      const oneOfSchemas = endpoint.outputUnionTypes.map(unionType => {
        const properties: any = {};
        const required: string[] = [];

        unionType.fields.forEach(field => {
          properties[field.name] = {
            type: this.mapTypeToOpenApiType(field.type),
            description: `${field.name} field`
          };

          if (!field.optional) {
            required.push(field.name);
          }
        });

        return {
          type: 'object',
          properties,
          required: required.length > 0 ? required : undefined,
          description: `Response type: ${unionType.typeName}`
        };
      });

      return {
        oneOf: oneOfSchemas,
        description: `Response for ${endpoint.method.toUpperCase()} ${endpoint.path} (union type)`
      };
    }

    // Handle regular fields
    if (!endpoint.outputFields || endpoint.outputFields.length === 0) {
      return {
        type: 'object',
        description: `Response for ${endpoint.method.toUpperCase()} ${endpoint.path}`
      };
    }

    // Generate properties schema from output fields
    const properties: any = {};
    const required: string[] = [];

    endpoint.outputFields.forEach(field => {
      properties[field.name] = {
        type: this.mapTypeToOpenApiType(field.type),
        description: `${field.name} field`
      };

      if (!field.optional) {
        required.push(field.name);
      }
    });

    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined,
      description: `Response for ${endpoint.method.toUpperCase()} ${endpoint.path}`
    };
  }

  /**
   * Map TypeScript type to OpenAPI type
   */
  private mapTypeToOpenApiType(tsType: string): any {
    const type = tsType.trim();
    
    // Handle union types (e.g., "string | number", "TypeA | TypeB")
    if (type.includes('|')) {
      return this.mapUnionType(type);
    }
    
    // Handle array types (e.g., "string[]", "Array<string>")
    if (type.includes('[]') || type.startsWith('Array<')) {
      return this.mapArrayType(type);
    }
    
    // Handle primitive types
    const lowerType = type.toLowerCase();
    if (lowerType.includes('string')) return 'string';
    if (lowerType.includes('number') || lowerType.includes('int') || lowerType.includes('float')) return 'number';
    if (lowerType.includes('boolean')) return 'boolean';
    if (lowerType.includes('object') || lowerType.includes('{}')) return 'object';
    if (lowerType.includes('null')) return 'null';
    if (lowerType.includes('undefined')) return 'null'; // undefined maps to null in OpenAPI
    
    // Handle complex types (interfaces, classes) - return as object
    if (type.includes('I') || type.includes('Model') || type.includes('Request') || type.includes('Response')) {
      return 'object';
    }
    
    // Default to string for unknown types
    return 'string';
  }

  /**
   * Map union types to OpenAPI oneOf schema
   */
  private mapUnionType(unionType: string): any {
    const types = unionType.split('|').map(t => t.trim());
    
    // Filter out null and undefined for cleaner schemas
    const nonNullTypes = types.filter(t => 
      !['null', 'undefined'].includes(t.toLowerCase())
    );
    
    // If only one non-null type, return it directly
    if (nonNullTypes.length === 1) {
      return this.mapTypeToOpenApiType(nonNullTypes[0]);
    }
    
    // If all remaining types are primitive, use oneOf
    const primitiveTypes = nonNullTypes.filter(t => 
      ['string', 'number', 'boolean'].includes(t.toLowerCase())
    );
    
    if (primitiveTypes.length === nonNullTypes.length) {
      // All primitive types - use oneOf
      return {
        oneOf: nonNullTypes.map(t => this.mapTypeToOpenApiType(t))
      };
    }
    
    // Mixed types - use oneOf with proper mapping
    return {
      oneOf: nonNullTypes.map(t => this.mapTypeToOpenApiType(t))
    };
  }

  /**
   * Map array types to OpenAPI array schema
   */
  private mapArrayType(arrayType: string): any {
    // Extract the element type
    let elementType = 'string'; // default
    
    if (arrayType.includes('[]')) {
      elementType = arrayType.replace('[]', '').trim();
    } else if (arrayType.startsWith('Array<')) {
      elementType = arrayType.replace('Array<', '').replace('>', '').trim();
    }
    
    return {
      type: 'array',
      items: this.mapTypeToOpenApiType(elementType)
    };
  }

  /**
   * Generate responses for endpoint
   */
  private generateResponses(endpoint: ParsedEndpoint): any {
    // Generate schema from output fields
    const responseSchema = this.generateResponseSchema(endpoint);
    
    const responses: any = {
      '200': {
        description: 'Success',
        content: {
          'application/json': {
            schema: responseSchema
          }
        }
      }
    };

    // Add 201 for POST/PUT methods
    if (['post', 'put'].includes(endpoint.method.toLowerCase())) {
      responses['201'] = {
        description: 'Resource created/updated successfully',
        content: {
          'application/json': {
            schema: responseSchema
          }
        }
      };
    }

    // Add 204 for DELETE methods
    if (endpoint.method.toLowerCase() === 'delete') {
      responses['204'] = {
        description: 'Resource deleted successfully'
      };
    }

    return responses;
  }

  /**
   * Generate operation ID
   */
  private generateOperationId(method: string, path: string): string {
    const pathParts = path.split('/').filter(part => part && !part.startsWith('{'));
    const resource = pathParts[pathParts.length - 1] || 'resource';
    return `${method.toLowerCase()}_${path.replace(/[^a-zA-Z0-9]/g, '_')}`;
  }

  /**
   * Generate summary
   */
  private generateSummary(method: string, path: string): string {
    const action = this.getActionVerb(method);
    const resource = this.getResourceName(path);
    return `${action} ${resource}`;
  }

  /**
   * Get action verb from method
   */
  private getActionVerb(method: string): string {
    const verbs: Record<string, string> = {
      'get': 'Get',
      'post': 'Create',
      'put': 'Update',
      'delete': 'Delete',
      'patch': 'Update'
    };
    return verbs[method.toLowerCase()] || 'Process';
  }

  /**
   * Get resource name from path
   */
  private getResourceName(path: string): string {
    const pathParts = path.split('/').filter(part => part && !part.startsWith('{'));
    return pathParts[pathParts.length - 1] || 'resource';
  }

  /**
   * Generate tags for endpoint
   */
  private generateTagsForEndpoint(endpoint: ParsedEndpoint): string[] {
    const pathParts = endpoint.path.split('/').filter(part => part && !part.startsWith('{'));
    if (pathParts.length > 0) {
      const resourceName = pathParts[pathParts.length - 1];
      return [resourceName.charAt(0).toUpperCase() + resourceName.slice(1)];
    }
    return ['API'];
  }

  /**
   * Generate tags
   */
  private generateTags(endpoints: ParsedEndpoint[]): Array<{ name: string; description: string }> {
    const tagNames = new Set<string>();
    
    endpoints.forEach(endpoint => {
      const tags = this.generateTagsForEndpoint(endpoint);
      tags.forEach(tag => tagNames.add(tag));
    });

    return Array.from(tagNames).map(name => ({
      name,
      description: `${name} management operations`
    }));
  }

  /**
   * Generate components
   */
  private generateComponents(): any {
    return {
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
            statusCode: { type: 'integer' }
          },
          required: ['error', 'message', 'statusCode']
        }
      }
    };
  }

  /**
   * Normalize configuration
   */
  private normalizeConfig(config: OpenApiGeneratorConfig): Required<OpenApiGeneratorConfig> {
    return {
      info: {
        title: config.info?.title || 'API',
        version: config.info?.version || '1.0.0',
        description: config.info?.description || 'Generated API specification',
        contact: config.info?.contact,
        license: config.info?.license
      },
      servers: config.servers || [
        {
          url: 'http://localhost:3000',
          description: 'Development server'
        }
      ],
      tags: config.tags || [],
      schemas: config.schemas || {}
    };
  }
}
