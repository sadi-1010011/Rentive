import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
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

dotenv.config();

const app = express();

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : undefined;

app.use(
  cors({
    origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : true,
  }),
);
app.use(express.json());

// Basic health check route
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount routes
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
