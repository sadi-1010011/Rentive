import { Router } from 'express';
import {
  createCheckoutOrder,
  getSubscription,
  handleRazorpayWebhook,
  verifyPayment,
} from '../controllers/billing.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

// Public webhook verified strictly via HMAC-SHA256 signature
router.post('/webhook', handleRazorpayWebhook);

// Protected billing routes
router.use(requireAuth);
router.get('/subscription', getSubscription);
router.post('/checkout', createCheckoutOrder);
router.post('/verify', verifyPayment);

export default router;
