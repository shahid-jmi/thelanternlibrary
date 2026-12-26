import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The role GitHub deploys with (ci/github-deploy-role.yaml) must be allowed
// to create every kind of resource the app's template has; a missing one
// fails the deploy halfway and rolls it back (it happened with the alarms).
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const template = read('../../template.yaml');
const role = read('../../ci/github-deploy-role.yaml');

// What each CloudFormation resource type needs the role to be able to do.
const NEEDS: Record<string, string[]> = {
  Serverless: ['lambda:', 'iam:CreateRole', 'apigateway:', 'scheduler:'],
  Lambda: ['lambda:'],
  Logs: ['logs:'],
  ApiGatewayV2: ['apigateway:'],
  Scheduler: ['scheduler:'],
  IAM: ['iam:CreateRole'],
  SNS: ['sns:CreateTopic', 'sns:GetTopicAttributes', 'sns:Subscribe'],
  CloudWatch: ['cloudwatch:PutMetricAlarm', 'cloudwatch:DescribeAlarms'],
};

describe('the GitHub deploy role', () => {
  it('may create every kind of resource in template.yaml', () => {
    const services = [...new Set([...template.matchAll(/Type: AWS::(\w+)::/g)].map((m) => m[1]!))];
    for (const service of services) {
      expect(NEEDS, `no permission rule for AWS::${service} resources`).toHaveProperty(service);
      for (const action of NEEDS[service]!) {
        expect(role, `the deploy role can't ${action} (needed for AWS::${service})`).toContain(
          action
        );
      }
    }
  });
});
