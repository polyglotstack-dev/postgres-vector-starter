const OpenAI = require('openai');
const { redis } = require('../cache/redis');
const { query } = require('../db/postgres');
const crypto = require('crypto');
require('dotenv').config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Get embedding — checks Redis cache first
const getEmbedding = async (text) => {
  const hash = crypto.createHash('md5').update(text).digest('hex');
  const cacheKey = `embedding:${hash}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    console.log('✓ Embedding cache hit');
    return JSON.parse(cached);
  }

  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });

  const embedding = response.data[0].embedding;

  // Cache embeddings for 24 hours — they never change
  await redis.set(cacheKey, JSON.stringify(embedding), 'EX', 86400);

  return embedding;
};

// Store a document with its embedding
const indexDocument = async (title, content, metadata = {}) => {
  const embedding = await getEmbedding(content);

  const result = await query(
    `INSERT INTO documents (title, content, embedding, metadata)
     VALUES ($1, $2, $3, $4)
     RETURNING id, title`,
    [title, content, JSON.stringify(embedding), JSON.stringify(metadata)]
  );

  return result.rows[0];
};

// Find similar documents by semantic similarity
const similaritySearch = async (queryText, limit = 5) => {
  const embedding = await getEmbedding(queryText);

  const result = await query(
    `SELECT
       id,
       title,
       content,
       metadata,
       1 - (embedding <=> $1) AS similarity
     FROM documents
     ORDER BY embedding <=> $1
     LIMIT $2`,
    [JSON.stringify(embedding), limit]
  );

  return result.rows;
};

module.exports = { getEmbedding, indexDocument, similaritySearch };