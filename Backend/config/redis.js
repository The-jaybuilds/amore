const { createClient } = require('redis');

let client;
let connectionPromise;

async function getRedisClient() {
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error('REDIS_URL environment variable is not configured');
  }

  if (client?.isReady) {
    return client;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (client?.isOpen) {
    throw new Error('Redis is reconnecting and is not ready');
  }

  const nextClient = createClient({ url });
  nextClient.on('error', (error) => {
    console.error('Redis connection error:', error.message);
  });
  client = nextClient;
  connectionPromise = nextClient.connect()
    .then(() => nextClient)
    .catch((error) => {
      if (client === nextClient) {
        client = undefined;
      }
      throw error;
    })
    .finally(() => {
      connectionPromise = undefined;
    });

  return connectionPromise;
}

module.exports = { getRedisClient };
