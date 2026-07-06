import mongoose from 'mongoose';

const receiptSchema = new mongoose.Schema({
  userId: { type: String, required: true, default: 'anonymous_user' },
  itemName: { type: String, required: true },
  price: { type: Number, required: true },
  purchaseDate: { type: Date, required: true },
  warrantyMonths: { type: Number, required: true },
  expiryDate: { type: Date, required: true },
  imageUrl: { type: String, required: true },
  tags: [{ type: String }],
  isAlertSent: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('Receipt', receiptSchema);
