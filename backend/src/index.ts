import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from './middlewares/auth.middleware';
import { errorHandler } from './middlewares/error.middleware';
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import assetRoutes from './routes/asset.routes';
import customerRoutes from './routes/customer.routes';
import bookingRoutes from './routes/booking.routes';
import analyticsRoutes from './routes/analytics.routes';
import maintenanceRoutes from './routes/maintenance.routes';
import notificationRoutes from './routes/notifications.routes';
import billingRoutes from './routes/billing.routes';
import publicRoutes from './routes/public.routes';
import demoRoutes from './routes/demo.routes';
import remindersRoutes from './routes/reminders.routes';

dotenv.config();

const app = express();

// Trust single proxy (Render/Vercel/Fly) so express-rate-limit reads client IP accurately
app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

// Lightweight health check for uptime monitors (no DB work, no auth, no rate limit, no CORS block)
app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

// Rate limiting (protects API from abuse and brute-force traffic)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again shortly.' },
});
app.use('/api', apiLimiter);

// Strict CORS allowlist
const DEFAULT_PROD_ORIGINS = ['https://rentive-phi.vercel.app'];
const DEFAULT_DEV_ORIGINS = ['http://localhost:3000', 'http://localhost:5173'];

const envOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : [];

const allowedOrigins = new Set([
  ...DEFAULT_PROD_ORIGINS,
  ...envOrigins,
  ...(process.env.NODE_ENV === 'production' ? [] : DEFAULT_DEV_ORIGINS),
]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// Request body size limit (capture rawBody for Razorpay webhook HMAC verification)
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      if (buf && buf.length > 0) {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      }
    },
  }),
);

// Basic health check route
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount routes
app.use('/api/public', publicRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/reminders', remindersRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/assets', requireAuth, assetRoutes);
app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/bookings', requireAuth, bookingRoutes);
app.use('/api/analytics', requireAuth, analyticsRoutes);
app.use('/api/maintenance', requireAuth, maintenanceRoutes);
app.use('/api/notifications', requireAuth, notificationRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  process.stdout.write(`Rentive Backend API is running on port ${PORT}\n`);
});
