import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 5000);
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/receipt_app';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('JWT_SECRET is missing or too short. Copy server/.env.example to server/.env and set it.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production' && /replace-with|change-me|secret$/i.test(process.env.JWT_SECRET)) {
  console.error('JWT_SECRET still looks like a placeholder. Set a long random value before running in production.');
  process.exit(1);
}

try {
  // a small pool is plenty for one small server and stays inside Atlas free-tier connection limits
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000, maxPoolSize: Number(process.env.DB_POOL_SIZE || 10), minPoolSize: 1 });
  console.log('MongoDB connected');
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
}

const server = createApp().listen(port, () => console.log(`API running on http://localhost:${port}`));

// Let in-flight requests finish when the host restarts or redeploys the app.
async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
