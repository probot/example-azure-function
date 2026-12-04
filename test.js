import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { suite } from "uvu";
import * as assert from "uvu/assert";
import nock from "nock";
import {
  createAzureFunction,
  Probot,
  ProbotOctokit,
} from "@probot/adapter-azure-functions";

import app from "./app.js";

nock.disableNetConnect();

const test = suite("app");
test("comments on a signed issues.opened webhook", async () => {
  const secret = "test-webhook-secret";
  const probot = new Probot({
    // simple authentication as alternative to appId/privateKey
    githubToken: "test",
    secret,
    // disable logs
    logLevel: "warn",
    // disable request throttling and retries
    Octokit: ProbotOctokit.defaults({
      throttle: { enabled: false },
      retry: { enabled: false },
    }),
  });
  const handler = createAzureFunction(app, { probot });

  const mock = nock("https://api.github.com")
    .post(
      "/repos/probot/example-azure-function/issues/1/comments",
      (requestBody) => {
        assert.equal(requestBody, { body: "Hello, World!" });

        return true;
      }
    )
    .reply(201, {});

  const payload = JSON.stringify({
    action: "opened",
    repository: {
      owner: {
        login: "probot",
      },
      name: "example-azure-function",
    },
    issue: {
      number: 1,
    },
  });
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  const headers = new Headers({
    "x-github-delivery": "1",
    "x-github-event": "issues",
    "x-hub-signature-256": `sha256=${signature}`,
  });

  const response = await handler(
    { headers, text: async () => payload },
    {}
  );

  assert.equal(response, { status: 200, jsonBody: { ok: true } });
  assert.equal(mock.activeMocks(), []);
});

test.run();

const deploymentTest = suite("deployment parameters");
const deploymentScript = fileURLToPath(
  new URL("./scripts/create-deployment-parameters.sh", import.meta.url)
);

deploymentTest.before.each((context) => {
  context.directory = mkdtempSync(join(tmpdir(), "probot-azure-test-"));
});

deploymentTest.after.each((context) => {
  for (const file of readdirSync(context.directory)) {
    unlinkSync(join(context.directory, file));
  }
  rmdirSync(context.directory);
});

function runDeploymentScript(directory, overrides = {}) {
  return spawnSync(deploymentScript, {
    encoding: "utf8",
    env: {
      ...process.env,
      TMPDIR: directory,
      GITHUB_APP_ID: "12345",
      PRIVATE_KEY_FILE: join(directory, "private-key.pem"),
      WEBHOOK_SECRET: "test-secret",
      ...overrides,
    },
  });
}

deploymentTest("writes a restricted parameter file with the exact secret", ({ directory }) => {
  const key = "-----BEGIN TEST KEY-----\nexample\n-----END TEST KEY-----\n";
  const secret = "  secret \"$value\" 'quoted' \\\n";
  writeFileSync(join(directory, "private-key.pem"), key);

  const result = runDeploymentScript(directory, { WEBHOOK_SECRET: secret });
  assert.is(result.status, 0, result.stderr);
  const file = result.stdout.trimEnd();
  assert.is(dirname(file), directory);
  assert.is(statSync(file).mode & 0o777, 0o600);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).parameters, {
    githubAppId: { value: "12345" },
    githubPrivateKey: { value: Buffer.from(key).toString("base64") },
    githubWebhookSecret: { value: secret },
  });
});

deploymentTest("reports missing variables without creating a file", ({ directory }) => {
  for (const name of ["GITHUB_APP_ID", "PRIVATE_KEY_FILE", "WEBHOOK_SECRET"]) {
    const result = runDeploymentScript(directory, { [name]: "" });
    assert.is.not(result.status, 0);
    assert.match(result.stderr, name);
    assert.is(result.stdout, "");
    assert.equal(readdirSync(directory), []);
  }
});

deploymentTest("removes the temporary file when the key cannot be read", ({ directory }) => {
  const result = runDeploymentScript(directory);
  assert.is.not(result.status, 0);
  assert.match(result.stderr, "ENOENT");
  assert.is(result.stdout, "");
  assert.equal(readdirSync(directory), []);
});

deploymentTest("rejects an empty key and removes the temporary file", ({ directory }) => {
  writeFileSync(join(directory, "private-key.pem"), "");
  const result = runDeploymentScript(directory);
  assert.is.not(result.status, 0);
  assert.match(result.stderr, "PRIVATE_KEY_FILE must not be empty");
  assert.is(result.stdout, "");
  assert.equal(readdirSync(directory), ["private-key.pem"]);
});

deploymentTest.run();
