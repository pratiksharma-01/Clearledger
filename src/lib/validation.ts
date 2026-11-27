import { z } from "zod";
import {
  BILL_STATUSES,
  PAYMENT_METHODS,
  TRANSACTION_CONTEXTS,
} from "@/db/schema";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

const moneyInputSchema = z.union([
  z.string().trim().min(1),
  z.number().finite().nonnegative(),
]);

export const lineItemInputSchema = z.object({
  description: z.string().trim().min(1).max(300),
  hsnSac: z.string().trim().max(16).optional().nullable(),
  quantity: z.union([z.number().positive(), z.string().trim().min(1)]).optional(),
  unitPrice: moneyInputSchema.optional(),
  taxableAmount: moneyInputSchema,
  cgst: moneyInputSchema.optional(),
  sgst: moneyInputSchema.optional(),
  igst: moneyInputSchema.optional(),
  cess: moneyInputSchema.optional(),
  totalAmount: moneyInputSchema,
});

export const createBillInputSchema = z.object({
  vendorLegalName: z.string().trim().min(2).max(200),
  vendorGstin: z.string().trim().max(15).optional().nullable(),
  vendorAddress: z.string().trim().max(400).optional().nullable(),
  vendorState: z.string().trim().max(80).optional().nullable(),
  recipientGstin: z.string().trim().max(15).optional().nullable(),
  placeOfSupply: z.string().trim().max(100).optional().nullable(),
  transactionContext: z.enum(TRANSACTION_CONTEXTS).optional(),
  invoiceNumber: z.string().trim().min(1).max(100),
  invoiceDate: isoDateString,
  dueDate: isoDateString.optional().nullable(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase())
    .optional(),
  taxableAmount: moneyInputSchema,
  cgst: moneyInputSchema.optional(),
  sgst: moneyInputSchema.optional(),
  igst: moneyInputSchema.optional(),
  cess: moneyInputSchema.optional(),
  totalAmount: moneyInputSchema,
  expenseCategory: z.string().trim().min(2).max(100),
  status: z.enum(BILL_STATUSES).optional(),
  reviewerNotes: z.string().trim().max(2000).optional().nullable(),
  lineItems: z.array(lineItemInputSchema).max(100).optional(),
});

export const humanUpdateBillInputSchema = z.object({
  vendorLegalName: z.string().trim().min(2).max(200).optional(),
  vendorGstin: z.string().trim().max(15).optional().nullable(),
  vendorAddress: z.string().trim().max(400).optional().nullable(),
  vendorState: z.string().trim().max(80).optional().nullable(),
  recipientGstin: z.string().trim().max(15).optional().nullable(),
  placeOfSupply: z.string().trim().max(100).optional().nullable(),
  transactionContext: z.enum(TRANSACTION_CONTEXTS).optional(),
  invoiceNumber: z.string().trim().min(1).max(100).optional(),
  invoiceDate: isoDateString.optional(),
  dueDate: isoDateString.optional().nullable(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase())
    .optional(),
  taxableAmount: moneyInputSchema.optional(),
  cgst: moneyInputSchema.optional(),
  sgst: moneyInputSchema.optional(),
  igst: moneyInputSchema.optional(),
  cess: moneyInputSchema.optional(),
  totalAmount: moneyInputSchema.optional(),
  expenseCategory: z.string().trim().min(2).max(100).optional(),
  reviewerNotes: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(BILL_STATUSES).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().nullable(),
  paymentReference: z.string().trim().max(120).optional().nullable(),
  lineItems: z.array(lineItemInputSchema).max(100).optional(),
});

export const mcpUpdateBillMetadataSchema = z.object({
  expenseCategory: z.string().trim().min(2).max(100).optional(),
  dueDate: isoDateString.optional().nullable(),
  placeOfSupply: z.string().trim().max(100).optional().nullable(),
  transactionContext: z.enum(TRANSACTION_CONTEXTS).optional(),
  vendorAddress: z.string().trim().max(400).optional().nullable(),
  vendorState: z.string().trim().max(80).optional().nullable(),
  reviewerNotes: z.string().trim().max(2000).optional().nullable(),
});

export const loginInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});
