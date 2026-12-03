# Probot & Azure Functions example

This repository is an example of how to deploy the "Hello, World" of probot apps to [Azure Functions](https://azure.microsoft.com/en-us/services/functions).

The app uses ES modules, the [Azure Functions Node.js v4 programming model](https://learn.microsoft.com/azure/azure-functions/functions-node-upgrade-v4), and [`@probot/adapter-azure-functions`](https://github.com/probot/adapter-azure-functions) v2 (Probot 14). The function is registered in [`function.js`](function.js) and receives webhooks at `/api/ProbotFunction`.

## Local setup

Use Node.js 26 (see [`.nvmrc`](.nvmrc)). Install dependencies and start the Probot development server:

```
npm install
npm start
```

Open http://localhost:3000 and follow instructions to register a GitHub App for testing. When done, an `.env` file with your app's credentials will exist.

To run the same handler in the Azure Functions host, install [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) v4, add `FUNCTIONS_WORKER_RUNTIME=node` and your Probot environment variables to the `Values` of a `local.settings.json` file (ignored by Git), and run `func start`.

## Deployment through GitHub Actions

Create a Linux Function App with the Node.js 26 runtime. Node.js 26 is currently in preview on Azure.

In the Azure Console, navigate to `Function App` -> your app -> `Configuration` and add the environment variables required by Probot

- `APP_ID`
- `PRIVATE_KEY` (you can encode your key value at https://www.base64encode.org/)
- `WEBHOOK_SECRET`

Then in your repository settings, create two secrets:

1. `AZURE_CREDENTIALS`: see https://github.com/azure/login#configure-deployment-credentials for how to retrieve it from the Azure Console.
2. `AZURE_FUNCTION_APP_PUBLISH_PROFILE`: see https://github.com/Azure/functions-action#using-publish-profile-as-deployment-credential-recommended for how to retrieve it from the Azure Console.

## License

[ISC](LICENSE)
