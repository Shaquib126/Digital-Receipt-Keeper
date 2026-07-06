import express from 'express';
import { getUploadMiddleware } from '../config/cloudinary.js';
import { uploadReceipt, getReceipts, deleteReceipt, extractReceiptDetails } from '../controllers/receiptController.js';

const router = express.Router();

// Wrapper to lazy-load the upload middleware so it doesn't crash on server boot if env vars are missing
const uploadWrapper = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const upload = getUploadMiddleware();
    upload.single('receiptFile')(req, res, (err) => {
      if (err) {
         return res.status(400).json({ message: err.message });
      }
      next();
    });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

router.post('/extract', uploadWrapper, extractReceiptDetails);
router.post('/upload', uploadWrapper, uploadReceipt);
router.get('/', getReceipts);
router.delete('/:id', deleteReceipt);

export default router;
