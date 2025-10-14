import { OpenApiGenerator } from '../OpenApiGenerator';
import { ApiEndpoint } from '../interfaces/EndpointConfig';

describe('OpenApiGenerator', () => {
  let generator: OpenApiGenerator;

  beforeEach(() => {
    generator = new OpenApiGenerator({
      info: {
        title: 'Test API',
        version: '1.0.0',
        description: 'Test API for unit tests'
      },
      scopeGroup: 'TestService'
    });
  });

  describe('constructor', () => {
    it('should create generator with valid config', () => {
      expect(generator).toBeDefined();
      expect(generator.getConfig().info.title).toBe('Test API');
    });

    it('should create generator with empty config', () => {
      const emptyGenerator = new OpenApiGenerator();
      expect(emptyGenerator).toBeDefined();
      expect(emptyGenerator.getConfig().info.title).toBe('API');
      expect(emptyGenerator.getConfig().info.version).toBe('1.0.0');
    });

    it('should create generator with partial config', () => {
      const partialGenerator = new OpenApiGenerator({
        info: {
          title: 'Custom API'
        }
      });
      expect(partialGenerator).toBeDefined();
      expect(partialGenerator.getConfig().info.title).toBe('Custom API');
      expect(partialGenerator.getConfig().info.version).toBe('1.0.0');
    });
  });

  describe('addEndpoints', () => {
    it('should add multiple endpoints', () => {
      const endpoints: ApiEndpoint[] = [
        { uri: 'get:/api/v1/users', handler: 'getUsers' },
        { uri: 'post:/api/v1/users', handler: 'createUser' }
      ];

      generator.addEndpoints(endpoints);
      expect(generator.getEndpoints()).toHaveLength(2);
    });

    it('should add single endpoint', () => {
      const endpoint: ApiEndpoint = { uri: 'get:/api/v1/users', handler: 'getUsers' };

      generator.addEndpoint(endpoint);
      expect(generator.getEndpoints()).toHaveLength(1);
    });

    it('should clear endpoints', () => {
      generator.addEndpoint({ uri: 'get:/api/v1/users', handler: 'getUsers' });
      generator.clearEndpoints();
      expect(generator.getEndpoints()).toHaveLength(0);
    });
  });

  describe('generateOpenApiSpec', () => {
    it('should generate valid OpenAPI spec', () => {
      generator.addEndpoint({ uri: 'get:/api/v1/users', handler: 'getUsers' });

      const spec = generator.generateOpenApiSpec();

      expect(spec).toBeDefined();
      expect(spec.openapi).toBe('3.0.0');
      expect(spec.info.title).toBe('Test API');
      expect(spec.paths).toHaveProperty('/api/v1/users');
      expect(spec.paths['/api/v1/users']).toHaveProperty('get');
    });

    it('should generate spec with multiple endpoints', () => {
      generator.addEndpoints([
        { uri: 'get:/api/v1/users', handler: 'getUsers' },
        { uri: 'post:/api/v1/users', handler: 'createUser' },
        { uri: 'get:/api/v1/users/:id', handler: 'getUserById' }
      ]);

      const spec = generator.generateOpenApiSpec();

      expect(Object.keys(spec.paths)).toHaveLength(2); // /api/v1/users and /api/v1/users/:id
      expect(spec.paths['/api/v1/users']).toHaveProperty('get');
      expect(spec.paths['/api/v1/users']).toHaveProperty('post');
      expect(spec.paths['/api/v1/users/:id']).toHaveProperty('get');
    });

    it('should generate security schemes', () => {
      generator.addEndpoint({ uri: 'get:/api/v1/users', handler: 'getUsers' });

      const spec = generator.generateOpenApiSpec();

      expect(spec.components?.securitySchemes).toBeDefined();
      expect(Object.keys(spec.components?.securitySchemes || {})).toContain('TestServiceGetApiV1Users');
    });
  });

  describe('updateConfig', () => {
    it('should update configuration', () => {
      generator.updateConfig({
        info: {
          title: 'Updated API',
          version: '2.0.0',
          description: 'Updated description'
        }
      });

      const config = generator.getConfig();
      expect(config.info.title).toBe('Updated API');
      expect(config.info.version).toBe('2.0.0');
    });
  });
});
