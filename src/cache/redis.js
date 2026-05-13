const Redis = require('ioredis');
require('dotenv').config();

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  retryStrategy: (times) => Math.min(times * 50, 2000),
  maxRetriesPerRequest: 3,
});

redis.on('connect', () => console.log('✓ Redis connected'));
redis.on('error', (err) => console.error('✗ Redis error:', err.message));

const getOrFetch = async (key, fetchFn, ttlSeconds = 3600) => {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  const data = await fetchFn();
  await redis.set(key, JSON.stringify(data), 'EX', ttlSeconds);
  return data;
};

module.exports = { redis, getOrFetch };