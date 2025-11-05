const express = require('express');
const { body, validationResult } = require('express-validator');
const Book = require('../models/Book');
const auth = require('../middleware/auth');
const redis = require('redis');

const router = express.Router();

// Helper to get Redis client from app
function getRedisClient(req) {
  return req.app.get('redisClient');
}

// Redis key helpers
function booksCacheKey(userId) {
  return `books:${userId}`;
}
function bulkBooksKey(userId) {
  return `bulk_books:${userId}`;
}

// GET /books - List all books for the authenticated user (with Redis caching)
router.get('/', auth, async (req, res) => {
  const redisClient = req.app.get('redisClient');
  const cacheKey = booksCacheKey(req.user.userId);
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return res.json(JSON.parse(cached));
    const books = await Book.find({ userId: req.user.userId });
    await redisClient.set(cacheKey, JSON.stringify(books));
    res.json(books);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /books - Add a new book
router.post('/', auth, [
  body('title').notEmpty(),
  body('author').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const redisClient = req.app.get('redisClient');
  try {
    const book = new Book({ ...req.body, userId: req.user.userId });
    await book.save();
    await redisClient.del(booksCacheKey(req.user.userId)); // Invalidate cache
    res.status(201).json(book);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /books/:id - Update a book by ID
router.put('/:id', auth, async (req, res) => {
  const redisClient = req.app.get('redisClient');
  try {
    const book = await Book.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      req.body,
      { new: true }
    );
    if (!book) return res.status(404).json({ message: 'Book not found' });
    await redisClient.del(booksCacheKey(req.user.userId)); // Invalidate cache
    res.json(book);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /books/:id - Delete a book by ID
router.delete('/:id', auth, async (req, res) => {
  const redisClient = req.app.get('redisClient');
  try {
    const book = await Book.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });
    if (!book) return res.status(404).json({ message: 'Book not found' });
    await redisClient.del(booksCacheKey(req.user.userId)); // Invalidate cache
    res.json({ message: 'Book deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /books/bulk - Queue bulk books in Redis
router.post('/bulk', auth, [
  body('books').isArray({ min: 1 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const redisClient = req.app.get('redisClient');
  const books = req.body.books;
  try {
    await redisClient.rPush(bulkBooksKey(req.user.userId), books.map(b => JSON.stringify(b)));
    res.json({ message: 'Books will be added later.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
