#!/bin/sh
set -eu

: "${GITHUB_APP_ID:?GITHUB_APP_ID must be set}"
: "${PRIVATE_KEY_FILE:?PRIVATE_KEY_FILE must be set}"
: "${WEBHOOK_SECRET:?WEBHOOK_SECRET must be set}"

umask 077
PARAMETERS_FILE="$(mktemp "${TMPDIR:-/tmp}/probot-azure-XXXXXXXXXX")"
trap 'rm -f -- "$PARAMETERS_FILE"' EXIT

node --input-type=module - "$GITHUB_APP_ID" "$PRIVATE_KEY_FILE" "$PARAMETERS_FILE" <<'NODE'
import { readFileSync, writeFileSync } from "node:fs";

const [appId, privateKeyFile, outputFile] = process.argv.slice(2);
const privateKey = readFileSync(privateKeyFile).toString("base64");
if (!privateKey) {
  throw new Error("PRIVATE_KEY_FILE must not be empty.");
}
writeFileSync(outputFile, JSON.stringify({
  $schema: "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  contentVersion: "1.0.0.0",
  parameters: {
    githubAppId: { value: appId },
    githubPrivateKey: { value: privateKey },
    githubWebhookSecret: { value: process.env.WEBHOOK_SECRET },
  },
}), { mode: 0o600 });
NODE

printf '%s\n' "$PARAMETERS_FILE"
trap - EXIT
