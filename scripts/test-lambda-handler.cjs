process.env.AWS_LAMBDA_FUNCTION_NAME = 'Seyal_Server';
const path = require('path');

async function testLambdaHandler() {
  console.log('🧪 Testing AWS Lambda Handler with API Gateway HTTP API v2 payload...');

  // Dynamically import ES Module server/index.js
  const lambdaModule = await import('../server/index.js');
  const handler = lambdaModule.handler;

  if (typeof handler !== 'function') {
    throw new Error('Export "handler" is not a function in server/index.js!');
  }
  console.log('✅ Export "handler" detected successfully.');

  // Mock API Gateway HTTP API Payload Format 2.0 for GET /api/health
  const mockHealthEvent = {
    version: '2.0',
    routeKey: 'GET /api/health',
    rawPath: '/api/health',
    rawQueryString: '',
    headers: {
      accept: 'application/json',
      host: '0ghmafww24.execute-api.eu-north-1.amazonaws.com',
      'user-agent': 'TestAgent',
    },
    requestContext: {
      http: {
        method: 'GET',
        path: '/api/health',
        protocol: 'HTTP/1.1',
      },
      stage: '$default',
    },
    isBase64Encoded: false,
  };

  const mockContext = {
    callbackWaitsForEmptyEventLoop: true,
    functionName: 'Seyal_Server',
  };

  console.log('1. Invoking handler with /api/health...');
  const res1 = await handler(mockHealthEvent, mockContext);
  console.log('Response Status:', res1.statusCode);
  console.log('Response Body:', res1.body);

  if (res1.statusCode !== 200) {
    throw new Error(`Expected status 200 but got ${res1.statusCode}`);
  }
  console.log('✅ /api/health returned 200 OK!');

  // Test stage-prefixed path: /default_stage/api/health
  const mockStageEvent = {
    version: '2.0',
    routeKey: 'ANY /{proxy+}',
    rawPath: '/default_stage/api/health',
    rawQueryString: '',
    headers: {
      accept: 'application/json',
      host: '0ghmafww24.execute-api.eu-north-1.amazonaws.com',
    },
    requestContext: {
      http: {
        method: 'GET',
        path: '/default_stage/api/health',
        protocol: 'HTTP/1.1',
      },
      stage: 'default_stage',
    },
    isBase64Encoded: false,
  };

  console.log('\n2. Invoking handler with /default_stage/api/health (Stage stripping test)...');
  const res2 = await handler(mockStageEvent, mockContext);
  console.log('Stage-Stripped Status:', res2.statusCode);
  console.log('Stage-Stripped Body:', res2.body);

  if (res2.statusCode !== 200) {
    throw new Error(`Expected status 200 but got ${res2.statusCode}`);
  }
  console.log('✅ Stage-prefixed /default_stage/api/health returned 200 OK!');

  // Test newly configured AWS route: /default/Seyal_Server/api/health
  const mockSeyalServerEvent = {
    version: '2.0',
    routeKey: 'ANY /Seyal_Server/{proxy+}',
    rawPath: '/default/Seyal_Server/api/health',
    rawQueryString: '',
    headers: {
      accept: 'application/json',
      host: '0ghmafww24.execute-api.eu-north-1.amazonaws.com',
    },
    requestContext: {
      http: {
        method: 'GET',
        path: '/default/Seyal_Server/api/health',
        protocol: 'HTTP/1.1',
      },
      stage: 'default',
    },
    isBase64Encoded: false,
  };

  console.log('\n3. Invoking handler with /default/Seyal_Server/api/health...');
  const res3 = await handler(mockSeyalServerEvent, mockContext);
  console.log('Seyal_Server Path Status:', res3.statusCode);
  console.log('Seyal_Server Path Body:', res3.body);

  if (res3.statusCode !== 200) {
    throw new Error(`Expected status 200 but got ${res3.statusCode}`);
  }
  console.log('✅ /default/Seyal_Server/api/health returned 200 OK!');

  console.log('\n🎉 ALL LAMBDA SIMULATION TESTS PASSED!');
  process.exit(0);
}

testLambdaHandler().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
