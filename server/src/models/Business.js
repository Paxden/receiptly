import mongoose from 'mongoose';
import { THEME_KEYS } from '../utils/docTypes.js';

const businessSchema = new mongoose.Schema(
  {
    businessName: { type: String, required: [true, 'Business name is required'], trim: true, maxlength: 120 },
    ownerName: { type: String, trim: true, maxlength: 120 },
    email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 40 },
    address: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 80 },
    country: { type: String, trim: true, maxlength: 80, default: 'Nigeria' },
    website: { type: String, trim: true, maxlength: 100 },
    taxId: { type: String, trim: true, maxlength: 60 },
    footerNote: { type: String, trim: true, maxlength: 300 },
    currency: { type: String, default: 'NGN' },
    receiptPrefix: { type: String, default: 'RCT', uppercase: true, maxlength: 6 },
    receiptCounter: { type: Number, default: 0 },
    invoicePrefix: { type: String, default: 'INV', uppercase: true, maxlength: 6 },
    invoiceCounter: { type: Number, default: 0 },
    quotationPrefix: { type: String, default: 'QUO', uppercase: true, maxlength: 6 },
    quotationCounter: { type: Number, default: 0 },
    theme: { type: String, enum: THEME_KEYS, default: 'classic' },
    logoData: { type: Buffer, select: false },
    logoType: { type: String },
    // password reset: only a hash of the emailed token is stored
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

export default mongoose.model('Business', businessSchema);
