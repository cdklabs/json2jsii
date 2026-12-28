import { JSONSchema4 } from 'json-schema';
import { TypeGenerator } from '../src';

describe('TypeGenerator.forStruct', () => {
  test('supports $defs references', () => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: {
        other: {
          $ref: '#/$defs/Other',
        },
      },
      $defs: {
        Other: {
          type: 'object',
          properties: {
            stringValue: { type: 'string' },
          },
          required: ['stringValue'],
        },
      },
    };

    const gen = TypeGenerator.forStruct('TestType', schema);
    expect(() => gen.render()).not.toThrow();
  });

  test('supports nested local references to recursive definitions', () => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: {
        route: { $ref: '#/definitions/config/route' },
      },
      definitions: {
        config: {
          route: {
            type: 'object',
            properties: {
              routes: {
                type: 'array',
                items: { $ref: '#/definitions/config/route' },
              },
            },
          },
        } as any,
      },
    };

    const source = TypeGenerator.forStruct('TestType', schema).render();
    expect(source).toContain('readonly route?: ConfigRoute;');
    expect(source).toContain('export interface ConfigRoute');
    expect(source).toContain('readonly routes?: ConfigRoute[];');
    expect(source).toContain('toJson_ConfigRoute(y)');
  });

  test('resolves escaped segments in nested $defs references', () => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: {
        data: { $ref: '#/$defs/group/properties/a~1b~0c' },
      },
      $defs: {
        group: {
          type: 'object',
          properties: {
            'a/b~c': { type: 'object', properties: { value: { type: 'number' } } },
          },
        },
      },
    };

    const source = TypeGenerator.forStruct('TestType', schema).render();
    expect(source).toContain('readonly value?: number;');
    expect(source).toContain('readonly data?: GroupPropertiesAbc;');
  });

  test('keeps literal definition names and passes them to a custom renderer', () => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: { route: { $ref: '#/definitions/config/route' } },
      definitions: {
        'config/route': { type: 'object', properties: { value: { type: 'string' } } },
      },
    };

    const source = TypeGenerator.forStruct('TestType', schema, {
      renderTypeName: name => name === 'config/route' ? 'LiteralRoute' : 'Other',
    }).render();
    expect(source).toContain('readonly route?: LiteralRoute;');
  });

  test('reports the full name when a nested definition is missing', () => {
    const gen = TypeGenerator.forStruct('TestType', {
      type: 'object',
      properties: { route: { $ref: '#/definitions/config/missing' } },
      definitions: { config: { type: 'object' } },
    });
    expect(() => gen.render()).toThrow('unable to find a definition for the $ref "config/missing"');
  });
});
