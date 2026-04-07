import express, { Request, Response } from 'express';
import { createClient } from 'redis';

// Create a new Express application
const app = express();
const port = 5001;

// Initialize Redis client
// Note: In a real app, you would pass your Redis URL here if it's not localhost:6379
// e.g., createClient({ url: 'redis://alice:foobared@awesome.redis.server:6380' });
const redisClient = createClient();

redisClient.on('error', (err) => console.log('Redis Client Error', err));

// Simulated slow database call
const fetchUserProfileFromDB = async (userId: string) => {
  console.log(`[DB] Fetching user profile for ${userId} from database...`);

  // Simulate a delay of 2 seconds (e.g., slow query or complex logic)
  await new Promise((resolve) => setTimeout(resolve, 2000));

  return {
    id: userId,
    name: `User ${userId}`,
    email: `user${userId}@example.com`,
    bio: 'Software engineer who loves learning about caching.',
    lastLogin: new Date().toISOString()
  };
};

// Start the server and connect to Redis
const startServer = async () => {
  // Connect to the Redis server
  await redisClient.connect();
  console.log('Connected to Redis');

  // Route: Get user profile with caching
  app.get('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const cacheKey = `user-profile:${id}`;

      // 1. Check if the data exists in Redis cache
      console.log(`[Cache] Checking for key: ${cacheKey}`);
      const cachedData = await redisClient.get(cacheKey);

      if (cachedData) {
        // Cache Hit: Data found in Redis
        console.log(`[Cache Hit] Returning cached data for user ${id}`);

        // Data is stored as a string in Redis, so we need to parse it back to JSON
        return res.json({
          source: 'cache',
          data: JSON.parse(cachedData)
        });
      }

      // 2. Cache Miss: Data not in Redis, fetch from Database
      console.log(`[Cache Miss] Data not found in cache for user ${id}`);
      const userData = await fetchUserProfileFromDB(id);

      // 3. Store the newly fetched data in Redis for future requests
      // We stringify the data before saving
      // EX: 60 means the cache will expire (be deleted) after 60 seconds
      console.log(`[Cache] Saving data for user ${id} to Redis...`);
      await redisClient.set(cacheKey, JSON.stringify(userData), {
        EX: 60
      });

      // 4. Return the data to the client
      return res.json({
        source: 'database',
        data: userData
      });

    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.listen(port, () => {
    console.log(`Example caching server running on http://localhost:${port}`);
    console.log(`Try fetching a user: curl http://localhost:${port}/api/users/123`);
    console.log(`Fetch the same user again to see the caching in action!`);
  });
};

// Start the example
startServer().catch(console.error);

export default app;
