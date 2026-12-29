import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createDemoSession,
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

const demoSessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many demo requests. Please wait a few minutes and try again.' },
});

export const publicInvoiceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many invoice requests. Please wait a few minutes and try again.' },
});

router.post('/demo/session', demoSessionLimiter, createDemoSession);
router.post('/waitlist', leadLimiter, submitWaitlist);
router.post('/contact', leadLimiter, submitContactInquiry);
router.get('/invoices/:token', publicInvoiceLimiter, getPublicInvoiceByToken);

export default router;
