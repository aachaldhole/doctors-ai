const logger = require('../utils/logger');

// In-memory cache for development (replaces Redis)
const memoryCache = new Map();
const memorySessions = new Map();
const rateLimitCounters = new Map();

// MongoDB removed - using JSON file and in-memory storage only

// In-memory cache implementation (replaces Redis)
async function initializeCache() {
  try {
    logger.info('Using in-memory cache (Redis disabled)');
    
    // Set up cache cleanup interval (every 5 minutes)
    setInterval(() => {
      cleanupExpiredCache();
    }, 5 * 60 * 1000);
    
    return true;
  } catch (error) {
    logger.error('Failed to initialize cache:', error);
    return false;
  }
}

function cleanupExpiredCache() {
  const now = Date.now();
  
  // Cleanup cache
  for (const [key, value] of memoryCache.entries()) {
    if (value.expiry && value.expiry < now) {
      memoryCache.delete(key);
    }
  }
  
  // Cleanup sessions
  for (const [key, value] of memorySessions.entries()) {
    if (value.expiry && value.expiry < now) {
      memorySessions.delete(key);
    }
  }
  
  // Cleanup rate limit counters
  for (const [key, value] of rateLimitCounters.entries()) {
    if (value.expiry && value.expiry < now) {
      rateLimitCounters.delete(key);
    }
  }
}

async function cacheGet(key) {
  try {
    const item = memoryCache.get(key);
    
    if (!item) {
      return null;
    }
    
    // Check if expired
    if (item.expiry && item.expiry < Date.now()) {
      memoryCache.delete(key);
      return null;
    }
    
    return item.value;
  } catch (error) {
    logger.error('Memory cache get error:', error);
    return null;
  }
}

async function cacheSet(key, value, ttl = 3600) {
  try {
    const expiry = ttl > 0 ? Date.now() + (ttl * 1000) : null;
    
    memoryCache.set(key, {
      value,
      expiry,
      createdAt: Date.now()
    });
    
    return true;
  } catch (error) {
    logger.error('Memory cache set error:', error);
    return false;
  }
}

async function cacheDel(key) {
  try {
    return memoryCache.delete(key);
  } catch (error) {
    logger.error('Memory cache delete error:', error);
    return false;
  }
}

// Session management
async function getSession(sessionId) {
  try {
    const item = memorySessions.get(sessionId);
    
    if (!item) {
      return null;
    }
    
    // Check if expired
    if (item.expiry && item.expiry < Date.now()) {
      memorySessions.delete(sessionId);
      return null;
    }
    
    return item.value;
  } catch (error) {
    logger.error('Session get error:', error);
    return null;
  }
}

async function setSession(sessionId, sessionData, ttl = 7200) { // 2 hours default
  try {
    const expiry = ttl > 0 ? Date.now() + (ttl * 1000) : null;
    
    memorySessions.set(sessionId, {
      value: sessionData,
      expiry,
      createdAt: Date.now()
    });
    
    return true;
  } catch (error) {
    logger.error('Session set error:', error);
    return false;
  }
}

async function deleteSession(sessionId) {
  try {
    return memorySessions.delete(sessionId);
  } catch (error) {
    logger.error('Session delete error:', error);
    return false;
  }
}

// Rate limiting with in-memory storage
async function incrementRateLimit(key, windowSize = 900, limit = 100) { // 15 minutes, 100 requests
  try {
    const now = Date.now();
    const windowStart = now - (windowSize * 1000);
    
    let counter = rateLimitCounters.get(key);
    
    if (!counter || counter.expiry < now) {
      // Create new counter
      counter = {
        count: 1,
        expiry: now + (windowSize * 1000),
        requests: [now]
      };
    } else {
      // Filter out old requests and add new one
      counter.requests = counter.requests.filter(time => time > windowStart);
      counter.requests.push(now);
      counter.count = counter.requests.length;
    }
    
    rateLimitCounters.set(key, counter);
    
    const remaining = Math.max(0, limit - counter.count);
    const allowed = counter.count <= limit;

    return {
      count: counter.count,
      remaining,
      allowed,
      resetTime: Math.ceil((counter.expiry - now) / 1000)
    };

  } catch (error) {
    logger.error('Rate limit error:', error);
    return { count: 1, remaining: limit - 1, allowed: true };
  }
}

module.exports = {
  initializeCache,
  cacheGet,
  cacheSet,
  cacheDel,
  getSession,
  setSession,
  deleteSession,
  incrementRateLimit
};
