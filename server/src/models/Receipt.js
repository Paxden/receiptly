import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'POS', 'Card', 'Cheque', 'Other'];

const itemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 0.0001 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const receiptSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    receiptNumber: { type: String, required: true },
    date: { type: Date, default: Date.now },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerEmail: { type: String, trim: true, lowercase: true },
    customerPhone: { type: String, trim: true, maxlength: 40 },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: 'NGN' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Cash' },
    notes: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: ['issued', 'void'], default: 'issued' },
    voidedAt: Date,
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

export default mongoose.model('Receipt', receiptSchema);
