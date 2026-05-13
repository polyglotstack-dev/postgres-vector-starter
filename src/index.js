const express = require('express');
const { testConnection } = require('./db/postgres');
const { redis } = require('./cache/redis');
const searchRoutes = require('./routes/search');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use('/api', searchRoutes);

app.get('/health', async (req, res) => {
  try {
    const { query } = require('./db/postgres');
    await query('SELECT 1');
    const ping = await redis.ping();
    res.json({
      status: 'ok',
      postgres: 'connected',
      pgvector: 'enabled',
      redis: ping === 'PONG' ? 'connected' : 'error'
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const start = async () => {
  await testConnection();
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`\n   GET  /health                — check all connections`);
    console.log(`   POST /api/documents         — index a document`);
    console.log(`   GET  /api/search?q=query    — semantic search`);
    console.log(`   GET  /api/documents         — list all documents\n`);
  });
};

start().catch(console.error);