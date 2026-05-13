const express = require('express');
const { indexDocument, similaritySearch } = require('../embeddings/embed');
const { query } = require('../db/postgres');
const { redis } = require('../cache/redis');
const crypto = require('crypto');

const router = express.Router();

// Index a new document
router.post('/documents', async (req, res) => {
  const { title, content, metadata } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: 'title and content are required' });
  }

  try {
    const doc = await indexDocument(title, content, metadata);
    res.status(201).json({ message: 'Document indexed', document: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Semantic search
router.get('/search', async (req, res) => {
  const { q, limit = 5 } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'q (query) parameter is required' });
  }

  try {
    // Cache search results for 5 minutes
    const cacheKey = `search:${crypto.createHash('md5').update(q).digest('hex')}:${limit}`;
    const cached = await redis.get(cacheKey);

    if (cached) {
      return res.json({ results: JSON.parse(cached), cached: true });
    }

    const results = await similaritySearch(q, parseInt(limit));
    await redis.set(cacheKey, JSON.stringify(results), 'EX', 300);

    res.json({ results, cached: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all documents
router.get('/documents', async (req, res) => {
  try {
    const result = await query(
      'SELECT id, title, metadata, created_at FROM documents ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;