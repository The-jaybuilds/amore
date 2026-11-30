const { afterEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { generateDatePlan } = require('../config/controllers/aiController');

const configNames = [
  'XAI_API_KEY',
  'XAI_MODEL',
  'OPENROUTER_API_KEY',
  'OPENROUTER_BASE_URL',
  'OPENROUTER_MODEL',
  'DASHSCOPE_API_KEY',
  'QWEN_BASE_URL',
  'QWEN_MODEL',
];
const originalConfig = Object.fromEntries(
  configNames.map((name) => [name, process.env[name]]),
);
const originalFetch = global.fetch;

afterEach(() => {
  for (const name of configNames) {
    if (originalConfig[name] === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = originalConfig[name];
    }
  }
  global.fetch = originalFetch;
});

function makeRequest() {
  return {
    body: {
      city: 'Delhi',
      time: '18:00',
      people: 2,
      budget: 5000,
      occasion: 'A first date',
      mood: 'A lovely dinner',
      atmosphere: 'Romantic',
    },
  };
}

function makeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function makeFetchResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('sends date-plan requests to the xAI Responses API', async () => {
  process.env.XAI_API_KEY = 'test-xai-key';
  delete process.env.XAI_MODEL;
  delete process.env.OPENROUTER_API_KEY;

  let fetchUrl;
  let fetchOptions;
  global.fetch = async (url, options) => {
    fetchUrl = url;
    fetchOptions = options;
    return {
      ok: true,
      json: async () => ({
        output: [{
          type: 'message',
          content: [{
            type: 'output_text',
            text: JSON.stringify({
              title: 'Delhi date',
              items: [
                { title: 'Dinner', type: 'Restaurant', description: 'Dinner together', time: '18:30', cost: 2000 },
                { title: 'Walk', type: 'Activity', description: 'An evening walk', time: '20:00', cost: 0 },
              ],
            }),
          }],
        }],
      }),
    };
  };

  const response = makeResponse();
  await generateDatePlan(makeRequest(), response);

  assert.equal(fetchUrl, 'https://api.x.ai/v1/responses');
  assert.equal(fetchOptions.headers.Authorization, 'Bearer test-xai-key');
  const request = JSON.parse(fetchOptions.body);
  assert.equal(request.model, 'grok-4.7');
  assert.equal(request.store, false);
  assert.match(request.instructions, /date-planning assistant/);
  assert.equal(JSON.parse(request.input).city, 'Delhi');
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.success, true);
});

test('sends date-plan requests to the OpenRouter chat completions endpoint', async () => {
  process.env.XAI_API_KEY = 'test-xai-key';
  process.env.OPENROUTER_API_KEY = 'test-key';
  process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
  process.env.OPENROUTER_MODEL = 'qwen/test-model';

  let fetchUrl;
  let fetchOptions;
  global.fetch = async (url, options) => {
    fetchUrl = url;
    fetchOptions = options;
    return makeFetchResponse({
      choices: [{
        message: {
          content: JSON.stringify({
            title: 'Delhi date',
            items: [
              { title: 'Dinner', type: 'Restaurant', description: 'Dinner together', time: '18:30', cost: 2000 },
              { title: 'Walk', type: 'Activity', description: 'An evening walk', time: '20:00', cost: 0 },
            ],
          }),
        },
      }],
    });
  };

  const response = makeResponse();
  await generateDatePlan(makeRequest(), response);

  assert.equal(String(fetchUrl), 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(fetchOptions.headers.get('authorization'), 'Bearer test-key');
  assert.equal(JSON.parse(fetchOptions.body).model, 'qwen/test-model');
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.success, true);
});

test('supports existing Qwen environment variable names with an OpenRouter URL', async () => {
  delete process.env.XAI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_BASE_URL;
  delete process.env.OPENROUTER_MODEL;
  process.env.DASHSCOPE_API_KEY = 'legacy-test-key';
  process.env.QWEN_BASE_URL = 'https://openrouter.ai/api/v1';
  process.env.QWEN_MODEL = 'qwen/test-model';

  let authorization;
  global.fetch = async (url, options) => {
    authorization = options.headers.get('authorization');
    return makeFetchResponse({
      choices: [{
        message: {
          content: JSON.stringify({
            title: 'Delhi date',
            items: [
              { title: 'Dinner', type: 'Restaurant', description: 'Dinner together', time: '18:30', cost: 2000 },
              { title: 'Walk', type: 'Activity', description: 'An evening walk', time: '20:00', cost: 0 },
            ],
          }),
        },
      }],
    });
  };

  const response = makeResponse();
  await generateDatePlan(makeRequest(), response);

  assert.equal(authorization, 'Bearer legacy-test-key');
  assert.equal(response.statusCode, 200);
});

test('rejects non-OpenRouter API URLs instead of sending credentials to them', async () => {
  delete process.env.XAI_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  process.env.OPENROUTER_BASE_URL = 'https://example.com/api/v1';
  let fetchCalled = false;
  global.fetch = async () => {
    fetchCalled = true;
    throw new Error('Unexpected request');
  };

  const response = makeResponse();
  await generateDatePlan(makeRequest(), response);

  assert.equal(response.statusCode, 503);
  assert.equal(fetchCalled, false);
});

test('requires a model ID for OpenRouter', async () => {
  delete process.env.XAI_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
  delete process.env.OPENROUTER_MODEL;
  let fetchCalled = false;
  global.fetch = async () => {
    fetchCalled = true;
    throw new Error('Unexpected request');
  };

  const response = makeResponse();
  await generateDatePlan(makeRequest(), response);

  assert.equal(response.statusCode, 503);
  assert.equal(fetchCalled, false);
});
