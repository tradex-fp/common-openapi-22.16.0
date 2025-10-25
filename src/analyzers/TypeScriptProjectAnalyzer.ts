/**
 * TypeScript Project Analyzer using TypeScript Compiler API
 * Provides IDE-like analysis of TypeScript projects
 */

import * as ts from 'typescript';
import * as path from 'path';
import * as fs from 'fs';

export interface MethodSignature {
  methodName: string;
  inputType: string;
  outputType: string;
  inputFields: Array<{
    name: string;
    type: string;
    optional: boolean;
  }>;
  outputFields: Array<{
    name: string;
    type: string;
    optional: boolean;
  }>;
  inputUnionTypes?: Array<{
    typeName: string;
    fields: Array<{
      name: string;
      type: string;
      optional: boolean;
    }>;
  }>;
  outputUnionTypes?: Array<{
    typeName: string;
    fields: Array<{
      name: string;
      type: string;
      optional: boolean;
    }>;
  }>;
}

export interface ParsedEndpoint {
  uri: string;
  handler: string;
  summary?: string;
  operationId?: string;
  method: string;
  path: string;
  pathParameters: string[];
  queryParameters: string[];
  inputType: string;
  outputType: string;
  hasRequestBody: boolean;
  inputFields: Array<{
    name: string;
    type: string;
    optional: boolean;
  }>;
  outputFields: Array<{
    name: string;
    type: string;
    optional: boolean;
  }>;
  inputUnionTypes?: Array<{
    typeName: string;
    fields: Array<{
      name: string;
      type: string;
      optional: boolean;
    }>;
  }>;
  outputUnionTypes?: Array<{
    typeName: string;
    fields: Array<{
      name: string;
      type: string;
      optional: boolean;
    }>;
  }>;
}

export class TypeScriptProjectAnalyzer {
  private program: ts.Program;
  private checker: ts.TypeChecker;
  private projectPath: string;

  constructor(projectPath: string, tsconfigPath?: string) {
    this.projectPath = projectPath;
    
    const configPath = tsconfigPath || path.join(projectPath, 'tsconfig.json');
    const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
    
    if (configFile.error) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] No tsconfig.json found, using default configuration`);
      // Use default configuration if no tsconfig.json
      const config = {
        compilerOptions: {
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
          moduleResolution: ts.ModuleResolutionKind.NodeJs,
          allowSyntheticDefaultImports: true,
          esModuleInterop: true,
          skipLibCheck: true,
          strict: true,
          resolveJsonModule: true
        }
      };
      
      this.program = ts.createProgram([], config.compilerOptions);
    } else {
      const config = ts.parseJsonConfigFileContent(
        configFile.config,
        ts.sys,
        path.dirname(configPath)
      );
      
      this.program = ts.createProgram(config.fileNames, config.options);
    }
    
    this.checker = this.program.getTypeChecker();
  }

  /**
   * Parse RequestHandler file and extract matchingList
   */
  parseRequestHandler(requestHandlerPath: string): ParsedEndpoint[] {
    console.log(`🔍 [TypeScriptProjectAnalyzer] Parsing RequestHandler: ${requestHandlerPath}`);
    
    // Try to get source file from program first
    let sourceFile = this.program.getSourceFile(requestHandlerPath);
    
    // If not found, create a new program with the specific file and related files
    if (!sourceFile) {
      console.log(`📁 [TypeScriptProjectAnalyzer] File not in program, creating new program for: ${requestHandlerPath}`);
      
      // Find related service files, common-model types, and interface files
      const serviceFiles = this.findServiceFiles(requestHandlerPath);
      const commonModelFiles = this.findCommonModelFiles(requestHandlerPath);
      const interfaceFiles = this.findInterfaceFiles(requestHandlerPath);
      const allFiles = [requestHandlerPath, ...serviceFiles, ...commonModelFiles, ...interfaceFiles];
      
      console.log(`📁 [TypeScriptProjectAnalyzer] Including files: ${allFiles.join(', ')}`);
      
      const config = {
        compilerOptions: {
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
          moduleResolution: ts.ModuleResolutionKind.NodeJs,
          allowSyntheticDefaultImports: true,
          esModuleInterop: true,
          skipLibCheck: true,
          strict: false,
          resolveJsonModule: true
        }
      };
      
      const newProgram = ts.createProgram(allFiles, config.compilerOptions);
      sourceFile = newProgram.getSourceFile(requestHandlerPath);
      
      if (!sourceFile) {
        throw new Error(`Source file not found: ${requestHandlerPath}`);
      }
      
      // Update program and checker for this analysis
      this.program = newProgram;
      this.checker = this.program.getTypeChecker();
    }

    const matchingList = this.extractMatchingList(sourceFile);
    console.log(`✅ [TypeScriptProjectAnalyzer] Found ${matchingList.length} endpoints in matchingList`, matchingList);

    const parsedEndpoints: ParsedEndpoint[] = [];

    for (const endpoint of matchingList) {
      console.log(`🔬 [TypeScriptProjectAnalyzer] Processing endpoint: ${endpoint.uri}`);
      
      const parsed = this.parseEndpoint(endpoint, sourceFile);
      if (parsed) {
        parsedEndpoints.push(parsed);
        console.log(`✅ [TypeScriptProjectAnalyzer] Parsed endpoint: ${parsed.uri}`);
      }
    }

    return parsedEndpoints;
  }

  /**
   * Extract matchingList array from RequestHandler class
   */
  private extractMatchingList(sourceFile: ts.SourceFile): Record<string, any>[] {
    let matchingList: any[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node)) {
        const matchingListMethod = this.findMatchingListMethod(node);
        if (matchingListMethod) {
          matchingList = this.extractArrayFromMethod(matchingListMethod);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return matchingList;
  }

  /**
   * Find matchingList method in class
   */
  private findMatchingListMethod(classNode: ts.ClassDeclaration): ts.MethodDeclaration | null {
    for (const member of classNode.members) {
      if (ts.isMethodDeclaration(member) && 
          ts.isIdentifier(member.name) && 
          member.name.text === 'matchingList') {
        return member;
      }
    }
    return null;
  }

  /**
   * Extract array from matchingList method
   */
  private extractArrayFromMethod(method: ts.MethodDeclaration): Record<string, any>[] {
    const endpoints: Record<string, any>[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isArrayLiteralExpression(node)) {
        for (const element of node.elements) {
          if (ts.isObjectLiteralExpression(element)) {
            const endpoint = this.extractEndpointObject(element);
            if (endpoint) {
              endpoints.push(endpoint);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(method);
    return endpoints;
  }

  /**
   * Extract endpoint object from object literal
   */
  private extractEndpointObject(obj: ts.ObjectLiteralExpression): Record<string, any> {
    const endpoint: any = {};

    for (const property of obj.properties) {
      if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name)) {
        const key = property.name.text;
        const value = this.extractValue(property.initializer);
        endpoint[key] = value;
      }
    }

    return endpoint;
  }

  /**
   * Extract value from expression
   */
  private extractValue(expr: ts.Expression): any {
    if (ts.isStringLiteral(expr)) {
      return expr.text;
    } else if (ts.isPropertyAccessExpression(expr)) {
      // Handle property access like this.favouristService.getFavourites
      const propertyName = expr.name.text;
      return propertyName;
    } else if (ts.isIdentifier(expr)) {
      return expr.text;
    }
    return 'unknown';
  }

  /**
   * Parse individual endpoint
   */
  private parseEndpoint(endpoint: Record<string, any>, sourceFile: ts.SourceFile): ParsedEndpoint | null {
    const { uri, handler, summary, operationId } = endpoint;
    
    if (!uri || !handler) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] Invalid endpoint: missing uri or handler`);
      return null;
    }

    // Parse URI to extract method and path
    const { method, path, pathParameters } = this.parseUri(uri);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Parsed URI: ${method}, ${path}, ${pathParameters}`);
    
    // Find handler method signature
    const methodSignature = this.findHandlerMethodSignature(handler, sourceFile);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Method signature: ${methodSignature}`);
    
    // Determine if request body is needed
    const hasRequestBody = this.needsRequestBody(method, path);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Has request body: ${hasRequestBody}`);
    
    // Extract query parameters for GET/DELETE methods
    const queryParameters = this.extractQueryParameters(method, methodSignature, pathParameters);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Query parameters: ${queryParameters}`);
    
    return {
      uri,
      handler,
      summary,
      operationId,
      method,
      path,
      pathParameters,
      queryParameters,
      inputType: methodSignature.inputType,
      outputType: methodSignature.outputType,
      hasRequestBody,
      inputFields: methodSignature.inputFields,
      outputFields: methodSignature.outputFields,
      inputUnionTypes: methodSignature.inputUnionTypes,
      outputUnionTypes: methodSignature.outputUnionTypes
    };
  }

  /**
   * Parse URI to extract method, path, and path parameters
   */
  private parseUri(uri: string): { method: string; path: string; pathParameters: string[] } {
    const colonIndex = uri.indexOf(':');
    if (colonIndex === -1) {
      return { method: 'get', path: uri, pathParameters: [] };
    }

    const method = uri.substring(0, colonIndex).toLowerCase();
    const path = uri.substring(colonIndex + 1);
    
    // Extract path parameters like {id}, {itemCode}
    const pathParamMatches = path.match(/\{([^}]+)\}/g);
    const pathParameters = pathParamMatches 
      ? pathParamMatches.map(match => match.slice(1, -1))
      : [];

    return { method, path, pathParameters };
  }

  /**
   * Find handler method signature in the project
   */
  private findHandlerMethodSignature(handler: string, sourceFile: ts.SourceFile): MethodSignature {
    console.log(`🔍 [TypeScriptProjectAnalyzer] Finding method signature for: ${handler}`);

    // First, try to find the service instance and trace to its source file
    const serviceSignature = this.findServiceMethodByTracing(handler, sourceFile);
    if (serviceSignature) {
      console.log(`✅ [TypeScriptProjectAnalyzer] Found service method signature: ${serviceSignature.inputType} -> ${serviceSignature.outputType}`);
      return serviceSignature;
    }

    // Fallback: search through all source files
    const sourceFiles = this.program.getSourceFiles();
    
    for (const file of sourceFiles) {
      const signature = this.findMethodInFile(file, handler);
      if (signature) {
        console.log(`✅ [TypeScriptProjectAnalyzer] Found method signature: ${signature.inputType} -> ${signature.outputType}`);
        return signature;
      }
    }

    console.warn(`⚠️ [TypeScriptProjectAnalyzer] Method signature not found for: ${handler}`);
    return {
      methodName: handler,
      inputType: 'unknown',
      outputType: 'unknown',
      inputFields: [],
      outputFields: []
    };
  }

  /**
   * Find service files related to the RequestHandler
   */
  private findServiceFiles(requestHandlerPath: string): string[] {
    const serviceFiles: string[] = [];
    const requestHandlerDir = path.dirname(requestHandlerPath);
    
    // Common service file patterns
    const possibleServiceFiles = [
      path.join(requestHandlerDir, '../services/FavouristService.ts'),
      path.join(requestHandlerDir, '../services/Service.ts'),
      path.join(requestHandlerDir, '../services/DefaultService.ts'),
      path.join(requestHandlerDir, '../Service.ts'),
      path.join(requestHandlerDir, 'FavouristService.ts'),
      path.join(requestHandlerDir, 'Service.ts')
    ];
    
    for (const serviceFile of possibleServiceFiles) {
      if (fs.existsSync(serviceFile)) {
        serviceFiles.push(serviceFile);
        console.log(`📁 [TypeScriptProjectAnalyzer] Found service file: ${serviceFile}`);
      }
    }
    
    return serviceFiles;
  }

  /**
   * Find service method by tracing the service instance to its source file
   */
  private findServiceMethodByTracing(methodName: string, sourceFile: ts.SourceFile): MethodSignature | null {
    console.log(`🔍 [TypeScriptProjectAnalyzer] Tracing service instance for method: ${methodName}`);
    
    // Find the RequestHandler class
    let requestHandlerClass: ts.ClassDeclaration | null = null;
    
    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node)) {
        const className = node.name?.text;
        if (className && className.includes('RequestHandler')) {
          requestHandlerClass = node;
        }
      }
      ts.forEachChild(node, visit);
    };
    
    visit(sourceFile);
    
    if (!requestHandlerClass) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] RequestHandler class not found`);
      return null;
    }
    
    // Find service property (e.g., favouristService)
    const serviceProperty = this.findServiceProperty(requestHandlerClass);
    if (!serviceProperty) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] Service property not found in RequestHandler`);
      return null;
    }
    
    console.log(`📁 [TypeScriptProjectAnalyzer] Found service property: ${serviceProperty.name}`);
    
    // Get the type of the service property
    const serviceType = this.getServiceType(serviceProperty);
    if (!serviceType) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] Could not determine service type`);
      return null;
    }
    
    console.log(`📁 [TypeScriptProjectAnalyzer] Service type: ${serviceType}`);
    
    // Find the service file and analyze the method
    const serviceFile = this.findServiceFileByType(serviceType);
    if (!serviceFile) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] Service file not found for type: ${serviceType}`);
      return null;
    }
    
    console.log(`📁 [TypeScriptProjectAnalyzer] Found service file: ${serviceFile}`);
    
    // Analyze the method in the service file
    const serviceSourceFile = this.program.getSourceFile(serviceFile);
    if (!serviceSourceFile) {
      console.warn(`⚠️ [TypeScriptProjectAnalyzer] Could not load service file: ${serviceFile}`);
      return null;
    }
    
    return this.findMethodInFile(serviceSourceFile, methodName);
  }

  /**
   * Find service property in RequestHandler class
   */
  private findServiceProperty(classNode: ts.ClassDeclaration): ts.PropertyDeclaration | null {
    for (const member of classNode.members) {
      if (ts.isPropertyDeclaration(member)) {
        const propertyName = member.name?.getText();
        if (propertyName && propertyName.includes('Service')) {
          return member;
        }
      }
    }
    return null;
  }

  /**
   * Get the type of the service property
   */
  private getServiceType(property: ts.PropertyDeclaration): string | null {
    if (property.type) {
      const typeText = property.type.getText();
      console.log(`🔍 [TypeScriptProjectAnalyzer] Property type text: ${typeText}`);
      
      // Extract type name from type annotation
      if (ts.isTypeReferenceNode(property.type)) {
        return property.type.typeName.getText();
      }
    }
    
    // Try to get type from symbol
    const symbol = this.checker.getSymbolAtLocation(property);
    if (symbol) {
      const type = this.checker.getTypeOfSymbolAtLocation(symbol, property);
      const typeString = this.checker.typeToString(type);
      console.log(`🔍 [TypeScriptProjectAnalyzer] Symbol type: ${typeString}`);
      return typeString;
    }
    
    return null;
  }


  /**
   * Find common-model files
   */
  private findCommonModelFiles(requestHandlerPath: string): string[] {
    const commonModelFiles: string[] = [];
    
    // Look for node_modules/common-model
    const requestHandlerDir = path.dirname(requestHandlerPath);
    let currentDir = requestHandlerDir;
    
    // Walk up the directory tree to find node_modules
    while (currentDir !== path.dirname(currentDir)) {
      const nodeModulesPath = path.join(currentDir, 'node_modules', 'common-model');
      if (fs.existsSync(nodeModulesPath)) {
        const distPath = path.join(nodeModulesPath, 'dist');
        if (fs.existsSync(distPath)) {
          const files = this.findFilesByPattern(distPath, '**/*.d.ts');
          commonModelFiles.push(...files);
        }
        break;
      }
      currentDir = path.dirname(currentDir);
    }
    
    return commonModelFiles;
  }

  /**
   * Find interface files (request/response models)
   */
  private findInterfaceFiles(requestHandlerPath: string): string[] {
    const interfaceFiles: string[] = [];
    const requestHandlerDir = path.dirname(requestHandlerPath);
    
    // Look for common interface file patterns
    const searchDirs = [
      path.join(requestHandlerDir, '..', 'models'),
      path.join(requestHandlerDir, '..', 'interfaces'),
      path.join(requestHandlerDir, '..', 'types'),
      path.join(requestHandlerDir, '..', '..', 'models'),
      path.join(requestHandlerDir, '..', '..', 'interfaces'),
      path.join(requestHandlerDir, '..', '..', 'types')
    ];
    
    for (const searchDir of searchDirs) {
      if (fs.existsSync(searchDir)) {
        const files = this.findFilesByPattern(searchDir, '**/*.ts');
        interfaceFiles.push(...files);
      }
    }
    
    return interfaceFiles;
  }

  /**
   * Find files by pattern
   */
  private findFilesByPattern(directory: string, pattern: string): string[] {
    const files: string[] = [];
    
    try {
      const entries = fs.readdirSync(directory, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        
        if (entry.isDirectory()) {
          files.push(...this.findFilesByPattern(fullPath, pattern));
        } else if (entry.isFile() && entry.name.endsWith('.ts')) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      // Ignore errors
    }
    
    return files;
  }

  /**
   * Find service file by type name
   */
  private findServiceFileByType(typeName: string): string | null {
    const sourceFiles = this.program.getSourceFiles();
    
    console.log(`🔍 [TypeScriptProjectAnalyzer] Searching for type: ${typeName} in ${sourceFiles.length} files`);
    
    for (const file of sourceFiles) {
      let found = false;
      
      const visit = (node: ts.Node) => {
        if (ts.isClassDeclaration(node)) {
          const className = node.name?.text;
          // console.log(`🔍 [TypeScriptProjectAnalyzer] Found class: ${className} in ${file.fileName}`);
          if (className === typeName) {
            found = true;
            return;
          }
        }
        ts.forEachChild(node, visit);
      };
      
      visit(file);
      
      if (found) {
        console.log(`📁 [TypeScriptProjectAnalyzer] Found service file: ${file.fileName}`);
        return file.fileName;
      }
    }
    
    console.warn(`⚠️ [TypeScriptProjectAnalyzer] Service file not found for type: ${typeName}`);
    return null;
  }

  /**
   * Find service method by looking for service class in the same file
   */
  private findServiceMethod(methodName: string, sourceFile: ts.SourceFile): MethodSignature | null {
    // Look for service class in the same file
    let serviceClass: ts.ClassDeclaration | null = null;
    
    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node)) {
        const className = node.name?.text;
        if (className && className.includes('Service')) {
          serviceClass = node;
        }
      }
      ts.forEachChild(node, visit);
    };
    
    visit(sourceFile);
    
    if (serviceClass) {
      return this.analyzeClassMethod(serviceClass, methodName);
    }
    
    return null;
  }

  /**
   * Find method in specific file
   */
  private findMethodInFile(sourceFile: ts.SourceFile, methodName: string): MethodSignature | null {
    let result: MethodSignature | null = null;

    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node)) {
        const methodResult = this.analyzeClassMethod(node, methodName);
        if (methodResult) {
          result = methodResult;
          return;
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return result;
  }

  /**
   * Analyze method in class
   */
  private analyzeClassMethod(classNode: ts.ClassDeclaration, methodName: string): MethodSignature | null {
    for (const member of classNode.members) {
      if (ts.isMethodDeclaration(member) && 
          ts.isIdentifier(member.name) && 
          member.name.text === methodName) {
        
        const signature = this.checker.getSignatureFromDeclaration(member);
        if (!signature) continue;

        const parameters = signature.parameters;
        const returnType = this.checker.getReturnTypeOfSignature(signature);

        // Get first parameter type (input)
        let inputType: ts.Type | null = null;
        if (parameters.length > 0 && parameters[0].valueDeclaration) {
          // Try different approaches to get the type
          inputType = this.checker.getTypeOfSymbolAtLocation(parameters[0], parameters[0].valueDeclaration);
          
          // Fallback methods if the first one doesn't work
          if (!inputType || this.checker.typeToString(inputType) === 'any') {
            const typeOfSymbol = this.checker.getTypeOfSymbol(parameters[0]);
            if (typeOfSymbol && this.checker.typeToString(typeOfSymbol) !== 'any') {
              inputType = typeOfSymbol;
            } else {
              const typeAtLocation = this.checker.getTypeAtLocation(parameters[0].valueDeclaration);
              if (typeAtLocation && this.checker.typeToString(typeAtLocation) !== 'any') {
                inputType = typeAtLocation;
              }
            }
          }
        }

        const inputTypeString = inputType ? this.checker.typeToString(inputType) : 'unknown';
        
        // Check for union types in input
        if (inputTypeString.includes('|')) {
          console.log(`🔗 [TypeScriptProjectAnalyzer] Detected input union type: ${inputTypeString}`);
        }
        
        // Handle Promise return types - extract the actual return type from Promise<T>
        let outputTypeString = this.checker.typeToString(returnType);
        let actualReturnType = returnType;
        
        // Check if return type is a Promise
        if (outputTypeString.startsWith('Promise<')) {
          // Extract the type parameter from Promise<T>
          const promiseTypeArgs = (returnType as any).typeArguments;
          if (promiseTypeArgs && promiseTypeArgs.length > 0) {
            actualReturnType = promiseTypeArgs[0];
            outputTypeString = this.checker.typeToString(actualReturnType);
            console.log(`🔄 [TypeScriptProjectAnalyzer] Unwrapped Promise type: ${outputTypeString}`);
          }
        }
        
        // Check for union types
        if (outputTypeString.includes('|')) {
          console.log(`🔗 [TypeScriptProjectAnalyzer] Detected union type: ${outputTypeString}`);
        }

        // Extract input fields from interface
        const inputFields = this.extractInputFieldsFromType(inputType);
        
        // Extract output fields from the actual return type (not Promise)
        const outputFields = this.extractInputFieldsFromType(actualReturnType);
        
        // Extract union types for input and output
        const inputUnionTypes = inputType ? this.extractUnionTypes(inputType) : [];
        const outputUnionTypes = this.extractUnionTypes(actualReturnType);

        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Method: ${methodName}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Input type: ${inputTypeString}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Output type: ${outputTypeString}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Input fields: ${JSON.stringify(inputFields, null, 2)}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Output fields: ${JSON.stringify(outputFields, null, 2)}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Input union types: ${JSON.stringify(inputUnionTypes, null, 2)}`);
        console.log(`🔍 [TypeScriptProjectAnalyzer] analyzeClassMethod - Output union types: ${JSON.stringify(outputUnionTypes, null, 2)}`);

        return {
          methodName,
          inputType: inputTypeString,
          outputType: outputTypeString,
          inputFields,
          outputFields,
          inputUnionTypes: inputUnionTypes.length > 0 ? inputUnionTypes : undefined,
          outputUnionTypes: outputUnionTypes.length > 0 ? outputUnionTypes : undefined
        };
      }
    }
    return null;
  }

  /**
   * Extract input fields from type
   */
  private extractInputFieldsFromType(type: ts.Type | null): Array<{name: string; type: string; optional: boolean}> {
    if (!type) return [];

    const fields: Array<{name: string; type: string; optional: boolean}> = [];
    
    if (type.isUnion()) {
      console.log("🔗 [TypeScriptProjectAnalyzer] Processing union type with", (type as ts.UnionType).types.length, "types");
      const unionTypes = (type as ts.UnionType).types;
      
      // For union types, return empty fields array as we'll handle this separately
      // The union type information will be captured in the method signature
      console.log(`🔗 [TypeScriptProjectAnalyzer] Union type detected, returning empty fields for separate handling`);
      return [];
    }
    // Get all properties including inherited ones
    const properties = this.checker.getPropertiesOfType(type);
    console.log("properties", properties);
    
    // If no properties found, try to find the type by name in source files
    // This handles cases where the type resolution from method parameters fails
    if (properties.length === 0) {
      const typeName = this.checker.typeToString(type);
      const foundType = this.findTypeByName(typeName);
      if (foundType) {
        return this.extractFieldsFromResolvedType(foundType);
      }
    }
    
    // If still no properties found, try to get them from the interface declaration directly
    if (properties.length === 0) {
      const symbol = type.symbol;
      if (symbol && symbol.valueDeclaration && ts.isInterfaceDeclaration(symbol.valueDeclaration)) {
        const interfaceDecl = symbol.valueDeclaration;
        console.log(`🔍 [TypeScriptProjectAnalyzer] Found interface declaration: ${interfaceDecl.name.text}`);
        
        for (const member of interfaceDecl.members) {
          if (ts.isPropertySignature(member) && member.name && ts.isIdentifier(member.name)) {
            const propertyName = member.name.text;
            const propertyType = member.type ? this.checker.typeToString(this.checker.getTypeFromTypeNode(member.type)) : 'any';
            const isOptional = !!member.questionToken;
            
            console.log(`🔍 [TypeScriptProjectAnalyzer] Interface property: ${propertyName} (${propertyType}) ${isOptional ? 'optional' : 'required'}`);
            
              // Skip common fields that are not query parameters
              if (['headers', 'sourceIp', 'deviceType'].includes(propertyName)) {
                console.log(`🔍 [TypeScriptProjectAnalyzer] Skipping common field: ${propertyName}`);
                continue;
              }
            
            fields.push({
              name: propertyName,
              type: propertyType,
              optional: isOptional
            });
          }
        }
      } else {
        // If still no properties, try to find the interface file directly
        const typeName = this.checker.typeToString(type);
        console.log(`🔍 [TypeScriptProjectAnalyzer] Trying to find interface file for: ${typeName}`);
        const interfaceFields = this.extractFieldsFromInterfaceFile(typeName);
        fields.push(...interfaceFields);
      }
    } else {
      // Use the enhanced approach with inheritance support
      return this.extractFieldsFromResolvedType(type);
    }

    console.log(`🔍 [TypeScriptProjectAnalyzer] Extracted fields: ${fields.map(f => f.name).join(', ')}`);
    return fields;
  }

  /**
   * Extract union types from a TypeScript type
   */
  private extractUnionTypes(type: ts.Type): Array<{typeName: string; fields: Array<{name: string; type: string; optional: boolean}>}> {
    if (!type.isUnion()) {
      return [];
    }

    const unionTypes = (type as ts.UnionType).types;
    const unionTypeInfo: Array<{typeName: string; fields: Array<{name: string; type: string; optional: boolean}>}> = [];

    for (const unionType of unionTypes) {
      const typeName = this.checker.typeToString(unionType);
      const fields = this.extractFieldsFromResolvedType(unionType);
      
      unionTypeInfo.push({
        typeName,
        fields
      });
    }

    console.log(`🔗 [TypeScriptProjectAnalyzer] Extracted ${unionTypeInfo.length} union types`);
    return unionTypeInfo;
  }

  /**
   * Extract fields from a properly resolved type
   */
  private extractFieldsFromResolvedType(type: ts.Type): Array<{name: string; type: string; optional: boolean}> {
    const fields: Array<{name: string; type: string; optional: boolean}> = [];
    
    // Get all properties including inherited ones
    const properties = this.checker.getPropertiesOfType(type);
    
    // Get base types to ensure we're getting inherited properties
    const baseTypes = type.getBaseTypes();
    
    // Collect properties from base types as well
    const baseTypeProperties: ts.Symbol[] = [];
    if (baseTypes) {
      for (const baseType of baseTypes) {
        const baseProperties = this.checker.getPropertiesOfType(baseType);
        baseTypeProperties.push(...baseProperties);
      }
    }
    
    // Combine all properties and remove duplicates
    const allUniqueProperties = new Map<string, ts.Symbol>();
    
    // Add properties from the main type
    for (const property of properties) {
      allUniqueProperties.set(property.name, property);
    }
    
    // Add properties from base types
    for (const property of baseTypeProperties) {
      if (!allUniqueProperties.has(property.name)) {
        allUniqueProperties.set(property.name, property);
      }
    }
    
    for (const [propertyName, property] of allUniqueProperties) {
      if (!property.valueDeclaration) continue;
      
      const propertyType = this.checker.getTypeOfSymbolAtLocation(property, property.valueDeclaration);
      const typeString = this.checker.typeToString(propertyType);
      const isOptional = !!(property.flags & ts.SymbolFlags.Optional);
      
      // Skip common fields that are not query parameters (including 'header')
      if (['headers', 'sourceIp', 'deviceType'].includes(propertyName)) {
        continue;
      }
      
      fields.push({
        name: propertyName,
        type: typeString,
        optional: isOptional
      });
    }

    return fields;
  }

  /**
   * Find type by name in all source files
   */
  private findTypeByName(typeName: string): ts.Type | null {
    const sourceFiles = this.program.getSourceFiles();
    
    for (const file of sourceFiles) {
      if (file.fileName.includes('node_modules')) continue; // Skip node_modules
      
      let foundType: ts.Type | null = null;
      
      const visit = (node: ts.Node) => {
        if (ts.isInterfaceDeclaration(node) && node.name.text === typeName) {
          console.log(`🔍 [TypeScriptProjectAnalyzer] Found interface declaration for: ${typeName}`);
          foundType = this.checker.getTypeAtLocation(node);
          console.log(`🔍 [TypeScriptProjectAnalyzer] Got type from interface: ${foundType ? this.checker.typeToString(foundType) : 'null'}`);
          return;
        }
        ts.forEachChild(node, visit);
      };
      
      visit(file);
      if (foundType) {
        console.log(`🔍 [TypeScriptProjectAnalyzer] Returning found type: ${this.checker.typeToString(foundType)}`);
        return foundType;
      }
    }
    
    console.log(`🔍 [TypeScriptProjectAnalyzer] Type not found: ${typeName}`);
    return null;
  }

  /**
   * Extract fields from interface file directly
   */
  private extractFieldsFromInterfaceFile(typeName: string): Array<{name: string; type: string; optional: boolean}> {
    const fields: Array<{name: string; type: string; optional: boolean}> = [];
    
    // Look for interface files in the program
    const sourceFiles = this.program.getSourceFiles();
    
    for (const file of sourceFiles) {
      if (file.fileName.includes('node_modules')) continue; // Skip node_modules
      
      const visit = (node: ts.Node) => {
        if (ts.isInterfaceDeclaration(node) && node.name.text === typeName) {
          console.log(`🔍 [TypeScriptProjectAnalyzer] Found interface in file: ${file.fileName}`);
          
          for (const member of node.members) {
            if (ts.isPropertySignature(member) && member.name && ts.isIdentifier(member.name)) {
              const propertyName = member.name.text;
              const propertyType = member.type ? this.checker.typeToString(this.checker.getTypeFromTypeNode(member.type)) : 'any';
              const isOptional = !!member.questionToken;
              
              console.log(`🔍 [TypeScriptProjectAnalyzer] Interface property: ${propertyName} (${propertyType}) ${isOptional ? 'optional' : 'required'}`);
              
              // Skip common fields that are not query parameters
              if (['headers', 'header', 'token', 'userData', 'sourceIp', 'deviceType'].includes(propertyName)) {
                console.log(`🔍 [TypeScriptProjectAnalyzer] Skipping common field: ${propertyName}`);
                continue;
              }
              
              fields.push({
                name: propertyName,
                type: propertyType,
                optional: isOptional
              });
            }
          }
        }
        ts.forEachChild(node, visit);
      };
      
      visit(file);
    }
    
    return fields;
  }

  /**
   * Determine if request body is needed
   */
  private needsRequestBody(method: string, path: string): boolean {
    const getOrDeleteMethods = ['get', 'delete'];
    return !getOrDeleteMethods.includes(method.toLowerCase());
  }

  /**
   * Extract query parameters for GET/DELETE methods
   */
  private extractQueryParameters(httpMethod: string, methodSignature: MethodSignature, pathParameters: string[]): string[] {
    // Only extract query parameters for GET/DELETE methods
    const queryMethods = ['get', 'delete'];
    if (!queryMethods.includes(httpMethod.toLowerCase())) {
      console.log(`🔍 [TypeScriptProjectAnalyzer] Skipping query parameters for ${httpMethod} method`);
      return [];
    }

    console.log(`🔍 [TypeScriptProjectAnalyzer] Extracting query parameters for ${httpMethod} method`);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Input fields: ${methodSignature.inputFields.map(f => f.name).join(', ')}`);
    console.log(`🔍 [TypeScriptProjectAnalyzer] Path parameters: ${pathParameters.join(', ')}`);

    // Filter out path parameters from input fields
    const queryParameters = methodSignature.inputFields
      .filter(field => !pathParameters.includes(field.name))
      .map(field => field.name);

    console.log(`🔍 [TypeScriptProjectAnalyzer] Query parameters: ${queryParameters.join(', ')}`);
    return queryParameters;
  }
}
