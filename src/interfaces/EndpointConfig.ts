/**
 * Endpoint configuration interfaces for OpenAPI generation
 */

export interface ApiEndpoint<T = any> {
  uri: string;
  handler: T;
  scopeName?: string;
  scopeGroup?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: EndpointParameter[];
  requestBody?: EndpointRequestBody;
  responses?: EndpointResponses;
  security?: EndpointSecurity[];
  deprecated?: boolean;
}

export interface EndpointParameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required?: boolean;
  schema?: {
    type: string;
    format?: string;
    enum?: any[];
    minimum?: number;
    maximum?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
  };
  example?: any;
}

export interface EndpointRequestBody {
  description?: string;
  required?: boolean;
  content: {
    [mediaType: string]: {
      schema?: any;
      example?: any;
    };
  };
}

export interface EndpointResponse {
  description: string;
  content?: {
    [mediaType: string]: {
      schema?: any;
      example?: any;
    };
  };
}

export interface EndpointResponses {
  [statusCode: string]: EndpointResponse;
}

export interface EndpointSecurity {
  [securityScheme: string]: string[];
}

export interface ParsedEndpoint {
  method: string;
  path: string;
  originalUri: string;
  pathParameters: string[];
  queryParameters: string[];
}

export interface ScopeConfig {
  name: string;
  group: string;
  description?: string;
}

export interface AnalyzedEndpoint extends ApiEndpoint {
  methodSignature?: {
    name: string;
    parameters: Array<{
      name: string;
      type: string;
      optional: boolean;
    }>;
    returnType: string;
  };
  inputType?: string;
  outputType?: string;
  pathParameters?: string[];
  queryParameters?: string[];
  hasRequestBody?: boolean;
  operationId?: string;
}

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
  scopeGroup?: string;
  defaultSecurityScheme?: string;
  securitySchemes?: Record<string, {
    type: 'oauth2' | 'apiKey' | 'http';
    description?: string;
    flows?: {
      clientCredentials?: {
        tokenUrl: string;
        scopes?: Record<string, string>;
      };
    };
    name?: string;
    in?: 'query' | 'header' | 'cookie';
    scheme?: string;
  }>;
  tags?: Array<{
    name: string;
    description?: string;
  }>;
  schemas?: Record<string, any>;
  customGenerators?: {
    scopeName?: (method: string, path: string, config?: any) => string;
    operationId?: (method: string, path: string, config?: any) => string;
    summary?: (method: string, path: string, config?: any) => string;
    description?: (method: string, path: string, config?: any) => string;
    tags?: (method: string, path: string, config?: any) => string[];
  };
}
