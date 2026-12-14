import * as fc from 'fast-check';
import { JSONSchema4 } from 'json-schema';
import { generate } from './util';
import { TypeGenerator } from '../src';

jest.setTimeout(3 * 60_000); // 3min

describe('prohibited member names', () => {
  describe('unit tests', () => {
    test("'build' property becomes 'buildValue'", () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'string' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      expect(output).toContain('readonly buildValue?:');
      expect(output).not.toMatch(/readonly build\?:/);
    });

    test("'equals' property becomes 'equalsValue'", () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          equals: { type: 'boolean' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      expect(output).toContain('readonly equalsValue?:');
      expect(output).not.toMatch(/readonly equals\?:/);
    });

    test("'hashcode' property becomes 'hashcodeValue'", () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          hashcode: { type: 'number' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      expect(output).toContain('readonly hashcodeValue?:');
      expect(output).not.toMatch(/readonly hashcode\?:/);
    });

    test('non-prohibited names remain unchanged', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          value: { type: 'number' },
          enabled: { type: 'boolean' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      expect(output).toContain('readonly name?:');
      expect(output).toContain('readonly value?:');
      expect(output).toContain('readonly enabled?:');
    });

    test('toJson correctly maps renamed properties to original names', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'string' },
          name: { type: 'string' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      // The toJson function should map buildValue back to 'build'
      expect(output).toContain("'build': obj.buildValue");
      expect(output).toContain("'name': obj.name");
    });

    test('prohibited names are case-insensitive', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          BUILD: { type: 'string' },
          Equals: { type: 'boolean' },
          HashCode: { type: 'number' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = gen.render();

      // After camelCase conversion, these become 'build', 'equals', 'hashCode'
      // which should be renamed to 'buildValue', 'equalsValue', 'hashCodeValue'
      expect(output).toContain('readonly buildValue?:');
      expect(output).toContain('readonly equalsValue?:');
      expect(output).toContain('readonly hashCodeValue?:');
    });

    test('renamed properties compile with jsii', async () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'object', properties: { name: { type: 'string' } } },
          equals: { type: 'boolean' },
          hashCode: { type: 'number' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      // generate() fails if jsii rejects the generated code
      const output = await generate(gen);

      expect(output).toContain('readonly buildValue?: TestStructBuild;');
      expect(output).toContain('readonly equalsValue?: boolean;');
      expect(output).toContain('readonly hashCodeValue?: number;');
      expect(output).not.toMatch(/readonly (build|equals|hashCode)_\?:/);

      // toJson writes the original keys
      expect(output).toContain("'build': toJson_TestStructBuild(obj.buildValue),");
      expect(output).toContain("'equals': obj.equalsValue,");
      expect(output).toContain("'hashCode': obj.hashCodeValue,");
    });
  });

  describe('conflicts with other properties', () => {
    test('a number is added if another property already has the new name', async () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
          buildValue: { type: 'string' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema);
      const output = await generate(gen);

      expect(output).toContain('readonly buildValue2?: boolean;');
      expect(output).toContain('readonly buildValue?: string;');
      expect(output).toContain("'build': obj.buildValue2,");
      expect(output).toContain("'buildValue': obj.buildValue,");
    });

    test('the new name does not depend on the order of the properties', () => {
      const build: JSONSchema4 = { type: 'boolean' };
      const buildValue: JSONSchema4 = { type: 'string' };

      const first = TypeGenerator.forStruct('TestStruct', { type: 'object', properties: { build, buildValue } }).render();
      const last = TypeGenerator.forStruct('TestStruct', { type: 'object', properties: { buildValue, build } }).render();

      for (const output of [first, last]) {
        expect(output).toContain("'build': obj.buildValue2,");
        expect(output).toContain("'buildValue': obj.buildValue,");
      }
    });

    test('the number goes up until the name is free', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
          build_value: { type: 'string' },
          buildValue2: { type: 'string' },
        },
      };

      const output = TypeGenerator.forStruct('TestStruct', schema).render();

      expect(output).toContain("'build': obj.buildValue3,");
      expect(output).toContain("'build_value': obj.buildValue,");
      expect(output).toContain("'buildValue2': obj.buildValue2,");
    });
  });

  describe('renderProhibitedMemberName', () => {
    test('chooses the name of a prohibited property', async () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'object', properties: { name: { type: 'string' } } },
          HashCode: { type: 'number' },
          name: { type: 'string' },
        },
      };
      const calls = new Array<[string, string]>();

      const gen = TypeGenerator.forStruct('TestStruct', schema, {
        renderProhibitedMemberName: (name, fqn) => {
          calls.push([name, fqn]);
          return fqn === 'TestStruct#build' ? 'buildConfig' : undefined;
        },
      });
      const output = await generate(gen);

      // only called for prohibited names, with the camelCase name and the schema fqn
      expect(calls).toEqual([['build', 'TestStruct#build'], ['hashCode', 'TestStruct#HashCode']]);
      expect(output).toContain('readonly buildConfig?: TestStructBuild;');
      // `undefined` keeps the default name
      expect(output).toContain('readonly hashCodeValue?: number;');
      expect(output).toContain("'build': toJson_TestStructBuild(obj.buildConfig),");
      expect(output).toContain("'HashCode': obj.hashCodeValue,");
    });

    test('can bring back the trailing underscore', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'string' },
        },
      };

      const output = TypeGenerator.forStruct('TestStruct', schema, {
        renderProhibitedMemberName: name => `${name}_`,
      }).render();

      expect(output).toContain('readonly build_?: string;');
      expect(output).toContain("'build': obj.build_,");
    });

    test('fails if another property already has the name', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
          buildConfig: { type: 'string' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema, {
        renderProhibitedMemberName: () => 'buildConfig',
      });

      expect(() => gen.render()).toThrow('renderProhibitedMemberName returned "buildConfig" for TestStruct#build, but another property of TestStruct already has that name');
    });

    test("can use another prohibited property's name, since that property is renamed too", () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
          equals: { type: 'boolean' },
        },
      };

      const output = TypeGenerator.forStruct('TestStruct', schema, {
        renderProhibitedMemberName: (_, fqn) => (fqn === 'TestStruct#build' ? 'equals' : undefined),
      }).render();

      expect(output).toContain("'build': obj.equals,");
      expect(output).toContain("'equals': obj.equalsValue,");
    });

    test('fails if two properties get the same name', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
          equals: { type: 'boolean' },
        },
      };

      const gen = TypeGenerator.forStruct('TestStruct', schema, {
        renderProhibitedMemberName: () => 'flag',
      });

      expect(() => gen.render()).toThrow('renderProhibitedMemberName returned "flag" for TestStruct#equals, but another property of TestStruct already has that name');
    });

    test('fails if the name is not a valid property name', () => {
      const schema: JSONSchema4 = {
        type: 'object',
        properties: {
          build: { type: 'boolean' },
        },
      };

      for (const name of ['', 'build config', '1build']) {
        const gen = TypeGenerator.forStruct('TestStruct', schema, {
          renderProhibitedMemberName: () => name,
        });

        expect(() => gen.render()).toThrow(`renderProhibitedMemberName returned "${name}" for TestStruct#build, which is not a valid property name`);
      }
    });
  });
});


/**
 * Property-based tests for prohibited name handling
 * Feature: reserved-word-property-names
 */
describe('prohibited member names - property tests', () => {
  const PROHIBITED_NAMES = ['build', 'equals', 'hashcode'];

  /**
   * Property 1: Prohibited names get a 'Value' suffix
   * Validates: Requirements 1.1
   *
   * For any property name that, after camelCase conversion, matches a prohibited
   * member name (case-insensitive), the emitted TypeScript property name SHALL
   * have a 'Value' suffix appended.
   */
  test('Property 1: Prohibited names get a Value suffix', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PROHIBITED_NAMES),
        (prohibitedName) => {
          const schema: JSONSchema4 = {
            type: 'object',
            properties: {
              [prohibitedName]: { type: 'string' },
            },
          };

          const gen = TypeGenerator.forStruct('TestStruct', schema);
          const output = gen.render();

          // The property should be renamed with a 'Value' suffix
          expect(output).toContain(`readonly ${prohibitedName}Value?:`);
          // The original name should not appear as a property
          expect(output).not.toMatch(new RegExp(`readonly ${prohibitedName}\\?:`));
        },
      ),
      { numRuns: 100 },
    );
  });
});


describe('prohibited member names - property tests (continued)', () => {
  const PROHIBITED_NAMES = ['build', 'equals', 'hashcode'];

  /**
   * Property 2: Non-prohibited names remain unchanged
   * Validates: Requirements 1.2
   *
   * For any property name that, after camelCase conversion, does NOT match any
   * prohibited member name, the emitted TypeScript property name SHALL equal
   * the camelCase-converted name.
   */
  test('Property 2: Non-prohibited names remain unchanged', () => {
    // Generate simple lowercase alphabetic property names that are not prohibited
    // Using lowercase-only alphabetic names avoids camelCase conversion complexity
    const validPropertyNameArb = fc.string({ minLength: 1, maxLength: 15 })
      .filter(s => /^[a-z]+$/.test(s))
      .filter(s => !PROHIBITED_NAMES.includes(s));

    fc.assert(
      fc.property(
        validPropertyNameArb,
        (propertyName) => {
          const schema: JSONSchema4 = {
            type: 'object',
            properties: {
              [propertyName]: { type: 'string' },
            },
          };

          const gen = TypeGenerator.forStruct('TestStruct', schema);
          const output = gen.render();

          // For lowercase-only alphabetic names, camelCase conversion is identity
          // The property should NOT have the 'Value' suffix
          expect(output).not.toContain(`readonly ${propertyName}Value?:`);
          // The property should appear with its original name
          expect(output).toContain(`readonly ${propertyName}?:`);
        },
      ),
      { numRuns: 100 },
    );
  });
});
