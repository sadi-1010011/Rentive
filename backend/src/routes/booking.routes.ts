import { Router } from 'express';
import {
  addBookingPayment,
  createBooking,
  deleteBooking,
  deleteBookingPayment,
  ensureBookingShareToken,
  extendBooking,
  getBookingById,
  getBookingPayments,
  getBookings,
  quoteBookingChange,
  regenerateBookingShareToken,
  returnBooking,
  reverseBookingPayment,
  revokeBookingShareToken,
  updateBooking,
} from '../controllers/booking.controller';
import {
  confirmConditionPhoto,
  deleteConditionPhoto,
  getBookingCondition,
  linkConditionPhotosToPayment,
  requestConditionPhotoUploadUrl,
  saveBookingConditionEvent,
} from '../controllers/condition.controller';

const router = Router();

router.get('/', getBookings);
router.get('/:id', getBookingById);
router.get('/:id/condition', getBookingCondition);
router.put('/:id/condition/:eventType', saveBookingConditionEvent);
router.post('/:id/condition-photos/upload-url', requestConditionPhotoUploadUrl);
router.post('/:id/condition-photos', confirmConditionPhoto);
router.delete('/:id/condition-photos/:photoId', deleteConditionPhoto);
router.post('/', createBooking);
router.post('/:id/share-token', ensureBookingShareToken);
router.post('/:id/share-token/regenerate', regenerateBookingShareToken);
router.delete('/:id/share-token', revokeBookingShareToken);
router.post('/:id/quote', quoteBookingChange);
router.post('/:id/extend', extendBooking);
router.post('/:id/return', returnBooking);
router.get('/:id/payments', getBookingPayments);
router.post('/:id/payments', addBookingPayment);
router.post('/:id/payments/:paymentId/condition-photos', linkConditionPhotosToPayment);
router.post('/:id/payments/:paymentId/reverse', reverseBookingPayment);
router.delete('/:id/payments/:paymentId', deleteBookingPayment);
router.put('/:id', updateBooking);
router.delete('/:id', deleteBooking);

export default router;
