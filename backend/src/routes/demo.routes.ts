import { Router } from 'express';
import { runDemoReset } from '../controllers/demo.controller';

const router = Router();

router.post('/reset', runDemoReset);

export default router;
