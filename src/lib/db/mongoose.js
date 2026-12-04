import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("Missing required environment variable: MONGODB_URI");
}

// Reuse the connection across hot reloads in dev and across invocations in
// serverless deployments by caching it on the global object.
let cached = global._mongooseConnection;

if (!cached) {
  cached = global._mongooseConnection = { conn: null, promise: null };
}

export async function connectToDatabase() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        // Tuned for Vercel serverless (PRODUCTION_READINESS_PLAN.md §5.1):
        // many short-lived function instances, each holding its own small
        // pool via the global-cache pattern above, rather than one
        // long-running process sharing one large pool. A low maxPoolSize
        // keeps any single instance from opening more connections to
        // MongoDB than it can ever actually use concurrently.
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      })
      .then((mongooseInstance) => mongooseInstance);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
