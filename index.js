require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cron = require('node-cron');
const redis = require('redis');

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// Redis client
const redisClient = redis.createClient({ url: process.env.REDIS_URL });
redisClient.connect().then(() => console.log('Redis connected')).catch(console.error);
app.set('redisClient', redisClient); // Make Redis client available to routes

// Models
const User = require('./models/User');
const Book = require('./models/Book');

// Routes
const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/books');

app.use('/auth', authRoutes);
app.use('/books', bookRoutes);

// Cron job for bulk book insertion
const processBulkBooks = require('./services/bulkBooksCron');
cron.schedule('*/2 * * * *', () => processBulkBooks(redisClient));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
