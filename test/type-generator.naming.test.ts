import { JSONSchema4 } from 'json-schema';
import { generate } from './util';
import { TypeGenerator } from '../src';

jest.setTimeout(3 * 60_000); // 3min

describe('normalizeTypeName', () => {
  test('no normalization needed', () => {
    expect(TypeGenerator.normalizeTypeName('Foo')).toEqual('Foo');
    expect(TypeGenerator.normalizeTypeName('FooBar')).toEqual('FooBar');
    expect(TypeGenerator.normalizeTypeName('Implement')).toEqual('Implement');
  });

  test('TLAs are converted to PascalCase', () => {
    expect(TypeGenerator.normalizeTypeName('ICQResource')).toEqual('IcqResource');
    expect(TypeGenerator.normalizeTypeName('IXXXFoo')).toEqual('IxxxFoo');
    expect(TypeGenerator.normalizeTypeName('IXXFoo')).toEqual('IxxFoo');
    expect(TypeGenerator.normalizeTypeName('STARTFooBARZingSOCalEND')).toEqual('StartFooBarZingSoCalEnd');
    expect(TypeGenerator.normalizeTypeName('VPC')).toEqual('Vpc');
    expect(TypeGenerator.normalizeTypeName('StorageIO')).toEqual('StorageIo');
    expect(TypeGenerator.normalizeTypeName('AFoo')).toEqual('AFoo');
  });

  test('Pluralized acronyms are converted to PascalCase', () => {
    expect(TypeGenerator.normalizeTypeName('VPCs')).toEqual('Vpcs');
    expect(TypeGenerator.normalizeTypeName('CRDs')).toEqual('Crds');
    expect(TypeGenerator.normalizeTypeName('ARNs')).toEqual('Arns');
    expect(TypeGenerator.normalizeTypeName('IDs')).toEqual('Ids');
    expect(TypeGenerator.normalizeTypeName('CPUs')).toEqual('Cpus');
    expect(TypeGenerator.normalizeTypeName('URLs')).toEqual('Urls');
    expect(TypeGenerator.normalizeTypeName('ExtraCRDs')).toEqual('ExtraCrds');
    expect(TypeGenerator.normalizeTypeName('CRDsConfig')).toEqual('CrdsConfig');
    expect(TypeGenerator.normalizeTypeName('VPCsAndARNs')).toEqual('VpcsAndArns');
    expect(TypeGenerator.normalizeTypeName('extra-CRDs')).toEqual('ExtraCrds');
    expect(TypeGenerator.normalizeTypeName('MyCRDsURL')).toEqual('MyCrdsUrl');
    expect(TypeGenerator.normalizeTypeName('MyCRDsHTTPServer')).toEqual('MyCrdsHttpServer');
  });

  test('Lowercase words are converted to PascalCase', () => {
    expect(TypeGenerator.normalizeTypeName('attributemanifests')).toEqual('Attributemanifests');
    expect(TypeGenerator.normalizeTypeName('attributemanifestsOptions')).toEqual('AttributemanifestsOptions');
    expect(TypeGenerator.normalizeTypeName('attributeMANIFESTSOptions')).toEqual('AttributeManifestsOptions');
  });
  test('Kebab-case names are converted to PascalCase', () => {
    expect(TypeGenerator.normalizeTypeName('AttributeManifests')).toEqual('AttributeManifests');
    expect(TypeGenerator.normalizeTypeName('Attribute-Manifests')).toEqual('AttributeManifests');
    expect(TypeGenerator.normalizeTypeName('Attribute-manifests')).toEqual('AttributeManifests');
    expect(TypeGenerator.normalizeTypeName('attribute-manifests')).toEqual('AttributeManifests');
    expect(TypeGenerator.normalizeTypeName('attribute-manifestsOptions')).toEqual('AttributeManifestsOptions');
    expect(TypeGenerator.normalizeTypeName('attribute-MANIFESTSOptions')).toEqual('AttributeManifestsOptions');
  });
});

describe('property name camelCasing', () => {
  test.each([
    ['installCRDs', 'installCrds'],
    ['maxCPUs', 'maxCpus'],
    ['VPCs', 'vpcs'],
    ['ARNs', 'arns'],
    ['CRDs', 'crds'],
    ['getURLs', 'getUrls'],
    ['userIDs', 'userIds'],
    ['IDs', 'ids'],
    ['podIPs', 'podIps'],
    ['s3URLs', 's3Urls'],
    ['allowedCIDRs', 'allowedCidrs'],
    ['APIs', 'apis'],
    ['HTTPs', 'https'],
    ['CRDsEnabled', 'crdsEnabled'],
    ['VPCsList', 'vpcsList'],
    ['APIsAndURLs', 'apisAndUrls'],
    ['install_CRDs', 'installCrds'],
    ['install-CRDs', 'installCrds'],
    ['CRDs_v1', 'crdsV1'],
    ['CRDs2', 'crds2'],
    ['$CRDs', 'crds'],
    ['kubernetes/CRDs', 'kubernetesCrds'],
  ])('preserves pluralized acronym in "%s" -> "%s"', (input, expected) => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: {
        [input]: { type: 'string' },
      },
    };

    const output = TypeGenerator.forStruct('TestStruct', schema).render();
    expect(output).toContain(`readonly ${expected}?: string;`);
    expect(output).toContain(`'${input}': obj.${expected},`);
  });

  test.each([
    ['HTTPServer', 'httpServer'],
    ['IOError', 'ioError'],
    ['XMLHttpRequest', 'xmlHttpRequest'],
    ['VPCConfiguration', 'vpcConfiguration'],
    ['OIDCIssuerURL', 'oidcIssuerUrl'],
    ['ClusterID', 'clusterId'],
    ['aB', 'aB'],
    ['aBs', 'aBs'],
    ['iOS', 'iOs'],
    ['iOSVersion', 'iOsVersion'],
    ['e2eTests', 'e2ETests'],
    ['myID', 'myId'],
    ['HTTPSServer', 'httpsServer'],
    ['DNSsec', 'dnSsec'],
    ['CRDS', 'crds'],
    ['As', 'as'],
    ['AsEnabled', 'asEnabled'],
  ])('preserves non-pluralized acronym / edge case "%s" -> "%s"', (input, expected) => {
    const schema: JSONSchema4 = {
      type: 'object',
      properties: {
        [input]: { type: 'string' },
      },
    };

    const output = TypeGenerator.forStruct('TestStruct', schema).render();
    expect(output).toContain(`readonly ${expected}?: string;`);
    expect(output).toContain(`'${input}': obj.${expected},`);
  });

  test('pluralized acronyms in nested object properties and $ref definitions compile with jsii', async () => {
    const schema: JSONSchema4 = {
      type: 'object',
      definitions: {
        TargetVPCs: {
          type: 'object',
          properties: {
            subnetIDs: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      properties: {
        installCRDs: { type: 'boolean' },
        maxCPUs: { type: 'number' },
        extraCRDs: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
          },
        },
        targetVPCs: { $ref: '#/definitions/TargetVPCs' },
      },
    };

    const gen = TypeGenerator.forStruct('TestStruct', schema);
    const output = await generate(gen);

    expect(output).toContain('readonly installCrds?: boolean;');
    expect(output).toContain('readonly maxCpus?: number;');
    expect(output).toContain('readonly extraCrds?: TestStructExtraCrds;');
    expect(output).toContain('readonly targetVpcs?: TargetVpcs;');
    expect(output).toContain('export interface TestStructExtraCrds {');
    expect(output).toContain('export interface TargetVpcs {');
    expect(output).toContain('readonly subnetIds?: string[];');
    expect(output).toContain("'installCRDs': obj.installCrds,");
    expect(output).toContain("'maxCPUs': obj.maxCpus,");
    expect(output).toContain("'extraCRDs': toJson_TestStructExtraCrds(obj.extraCrds),");
    expect(output).toContain("'targetVPCs': toJson_TargetVpcs(obj.targetVpcs),");
    expect(output).toContain("'subnetIDs': obj.subnetIds?.map(y => y),");
  });
});
