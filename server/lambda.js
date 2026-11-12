import serverless from 'serverless-http';
import app from './src/index.js';
import { connectDB } from './src/config/db.js';

const handler = serverless(app);

export const lambdaHandler = async (event, context) => {
  // Allow Lambda to freeze connection pool between invocations
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }

  // Ensure database connection is active or reused from warm cache
  await connectDB();

  return await handler(event, context);
};

export default lambdaHandler;
