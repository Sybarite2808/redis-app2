// services/bulkBooksCron.js
const Book = require('../models/Book');

function booksCacheKey(userId) {
  return `books:${userId}`;
}
function bulkBooksKey(userId) {
  return `bulk_books:${userId}`;
}

module.exports = async function processBulkBooks(redisClient) {
  try {
    // Get all keys matching bulk_books:*
    const keys = await redisClient.keys('bulk_books:*');
    for (const key of keys) {
      const userId = key.split(':')[1];
      const booksRaw = await redisClient.lRange(key, 0, -1);
      if (booksRaw.length === 0) continue;
      const books = booksRaw.map(b => JSON.parse(b));
      // Insert all books for this user
      const booksToInsert = books.map(b => ({ ...b, userId }));
      await Book.insertMany(booksToInsert);
      // Remove processed entries
      await redisClient.del(key);
      // Invalidate books cache for this user
      await redisClient.del(booksCacheKey(userId));
      console.log(`Processed bulk books for user ${userId}`);
    }
  } catch (err) {
    console.error('Bulk books cron error:', err);
  }
};
