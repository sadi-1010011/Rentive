import { Router } from 'express';
import {
  addCustomerDocument,
  createCustomer,
  deleteCustomer,
  deleteCustomerDocument,
  getCustomerById,
  getCustomerDocuments,
  getCustomers,
  updateCustomer,
  updateCustomerDocumentStatus,
} from '../controllers/customer.controller';

const router = Router();

router.get('/', getCustomers);
router.get('/:id', getCustomerById);
router.post('/', createCustomer);
router.put('/:id', updateCustomer);
router.delete('/:id', deleteCustomer);

// KYC Documents
router.get('/:id/documents', getCustomerDocuments);
router.post('/:id/documents', addCustomerDocument);
router.patch('/:id/documents/:docId', updateCustomerDocumentStatus);
router.delete('/:id/documents/:docId', deleteCustomerDocument);

export default router;
