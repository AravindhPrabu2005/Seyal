process.env.IS_SERVERLESS = 'true';

import serverless from 'serverless-http';
import app from './src/index.js';
import { connectDB } from './src/config/db.js';
import { checkAndDispatchDueReminders } from './src/services/pushService.js';

// Adapt Express application for AWS Lambda (supports HTTP API payload format 2.0 & 1.0)
const serverlessHandler = serverless(app);

/**
 * AWS Lambda Handler for Seyal_Server
 * Configured in AWS Lambda Console as: index.handler
 */
export const handler = async (event, context) => {
  // Allow Lambda to freeze connection pool across warm invocations
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }

  // Ensure MongoDB connection is connected or reused from warm container cache
  await connectDB();

  // Proactively check and dispatch any due push reminders
  checkAndDispatchDueReminders().catch(() => {});

  // Execute adapted Express request
  return await serverlessHandler(event, context);
};

export default handler;
