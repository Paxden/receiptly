import mongoose from 'mongoose';
import { DOC_TYPE_KEYS, LEGACY_DOC_TYPE_KEYS } from '../utils/docTypes.js';

export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'POS', 'Card', 'Cheque', 'Other'];

const itemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    // what the quantity is counted in: pcs, kg, yards, bags, hrs... optional
    unit: { type: String, trim: true, maxlength: 20 },
    quantity: { type: Number, required: true, min: 0.0001 },
    unitPrice: { type: Number, required: true, min: 0 },
    // gold items: quantity is the weight in grams, unitPrice = karat x rate
    karat: Number,
    rate: Number,
  },
  { _id: false },
);

const receiptSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    // receipt or invoice. Records saved before this field existed are receipts.
    docType: { type: String, enum: [...DOC_TYPE_KEYS, ...LEGACY_DOC_TYPE_KEYS], default: 'receipt' },
    receiptNumber: { type: String, required: true },
    date: { type: Date, default: Date.now },
    // invoices: payment due date.
    dueDate: Date,
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerEmail: { type: String, trim: true, lowercase: true },
    customerPhone: { type: String, trim: true, maxlength: 40 },
    customerCompany: { type: String, trim: true, maxlength: 120 },
    customerAddress: { type: String, trim: true, maxlength: 200 },
    itemMode: { type: String, enum: ['standard', 'gold'], default: 'standard' },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    // no tax on new documents; older ones keep theirs
    taxRate: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: 'NGN' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Cash' },
    notes: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: ['issued', 'void'], default: 'issued' },
    voidedAt: Date,
    // an invoice turned into a receipt once it is paid: the two point at each other
    convertedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Receipt' },
    convertedAt: Date,
    convertedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Receipt' },
    emailedTo: String,
    emailedAt: Date,
    // Random, unguessable token for the public PDF link shared on WhatsApp
    shareToken: { type: String, unique: true, sparse: true },
    sharedAt: Date,
    // Customer signature: a PNG drawn on the owner's phone or on the customer's own phone via signToken
    signToken: { type: String, unique: true, sparse: true },
    signatureData: { type: Buffer, select: false },
    signedAt: Date,
    signedVia: { type: String, enum: ['device', 'link'] },
  },
  { timestamps: true },
);

receiptSchema.index({ business: 1, receiptNumber: 1 }, { unique: true });
// the list (newest first, optionally one type) and the dashboard totals both start with the business
receiptSchema.index({ business: 1, createdAt: -1 });
receiptSchema.index({ business: 1, docType: 1, createdAt: -1 });
receiptSchema.index({ business: 1, status: 1, date: -1 });

export default mongoose.model('Receipt', receiptSchema);
