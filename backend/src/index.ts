import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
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

app.use(cors());
app.use(express.json());

// Basic health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

import { requireAuth } from './middlewares/auth.middleware';

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/assets', requireAuth, assetRoutes);
app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/bookings', requireAuth, bookingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/maintenance', requireAuth, maintenanceRoutes);
app.use('/api/notifications', notificationRoutes);

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Rentive Backend API is running on port ${PORT}`);
});
