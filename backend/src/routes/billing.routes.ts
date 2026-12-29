import { Router } from 'express';
import {
  createCheckoutOrder,
  getSubscription,
  getSubscriptionPaymentReceipt,
  listSubscriptionPayments,
  verifyPayment,
} from '../controllers/billing.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

// Note: POST /api/billing/webhook is mounted directly in src/index.ts BEFORE apiLimiter
// so HMAC-verified Razorpay webhook retry bursts are never dropped with HTTP 429.

// Protected billing routes
router.use(requireAuth);
router.get('/subscription', getSubscription);
router.get('/payments', listSubscriptionPayments);
router.get('/payments/:paymentId/receipt', getSubscriptionPaymentReceipt);
router.post('/checkout', createCheckoutOrder);
router.post('/verify', verifyPayment);

export default router;
