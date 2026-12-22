import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getPublicInvoiceByToken,
  submitContactInquiry,
  submitWaitlist,
} from '../controllers/public.controller';

const router = Router();

const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many submissions. Please wait a few minutes and try again.' },
});

router.post('/waitlist', leadLimiter, submitWaitlist);
router.post('/contact', leadLimiter, submitContactInquiry);
router.get('/invoices/:token', getPublicInvoiceByToken);

export default router;
