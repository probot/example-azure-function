import { app } from "@azure/functions";
import {
  createAzureFunction,
  createProbot,
} from "@probot/adapter-azure-functions";
import probotApp from "./app.js";

// The function name keeps the webhook URL at /api/ProbotFunction
app.http("ProbotFunction", {
  methods: ["POST"],
  authLevel: "anonymous",
  handler: createAzureFunction(probotApp, { probot: createProbot() }),
});
