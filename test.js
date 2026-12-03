import { createHmac } from "node:crypto";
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
