# Books Management API with Redis Caching and Cron Job

## Features
- User authentication (JWT)
- CRUD for books
- Redis caching for GET /books (per user)
- Bulk book insertion via Redis + cron job (every 2 min)
- MongoDB for persistent storage

## Setup Instructions

1. **Clone the repo & install dependencies:**
   ```sh
   npm install
   ```
2. **Configure environment variables:**
   - Create a `.env` file in the root with:
     ```env
     PORT=3000
     MONGODB_URI=mongodb://localhost:27017/booksapp
     JWT_SECRET=your_jwt_secret
     REDIS_URL=redis://localhost:6379
     ```
3. **Start MongoDB and Redis locally.**
4. **Run the app:**
   ```sh
   node index.js
   ```

## Bulk Books Insertion Flow
1. Send a POST request to `/books/bulk` with an array of books (authenticated).
2. Books are queued in Redis under a user-specific key.
3. Every 2 minutes, a cron job processes all pending bulk books for all users:
   - Reads from Redis
   - Inserts into MongoDB
   - Removes processed entries from Redis
   - Invalidates the user's books cache

## Testing Bulk Insertion
- Use Postman or curl to POST to `/books/bulk`.
- Wait up to 2 minutes for the cron job to process and insert books.
- Check `/books` to see the new books after processing.

## Notes
- All Redis keys are scoped by user ID.
- See code comments for details on caching and cron logic.
