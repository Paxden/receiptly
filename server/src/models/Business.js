import mongoose from 'mongoose';
import { THEME_KEYS } from '../utils/docTypes.js';

const businessSchema = new mongoose.Schema(
  {
    businessName: { type: String, required: [true, 'Business name is required'], trim: true, maxlength: 120 },
    // each company belongs to one user; a user can have several
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // the person who signs for the company, printed under the owner signature
    ownerName: { type: String, trim: true, maxlength: 120 },
    signatoryTitle: { type: String, trim: true, maxlength: 80 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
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
    // standard: quantity x price. gold: weight x karat x price per karat
    itemMode: { type: String, enum: ['standard', 'gold'], default: 'standard' },
    // printed on invoices and quotations so the customer knows where to pay
    bankName: { type: String, trim: true, maxlength: 80 },
    accountNumber: { type: String, trim: true, maxlength: 40 },
    accountName: { type: String, trim: true, maxlength: 120 },
    // the owner's signature: a PNG drawn in the company form
    signatureData: { type: Buffer, select: false },
    logoData: { type: Buffer, select: false },
    logoType: { type: String },
  },
  { timestamps: true },
);

export default mongoose.model('Business', businessSchema);
