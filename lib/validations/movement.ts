import { z } from 'zod';

const optionalPositiveCost = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().min(0, 'O custo não pode ser negativo.').nullable());

export const stockEntrySchema = z.object({
  product_id: z.string().uuid('Selecione um produto.'),
  quantity: z.coerce
    .number()
    .positive('A quantidade deve ser maior que zero.'),
  reason: z
    .string()
    .trim()
    .min(2, 'Informe o motivo da entrada.')
    .max(160),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  movement_date: z.string().optional(),
  unit_cost: optionalPositiveCost.optional(),
  batch_code: z.string().trim().max(80).optional().or(z.literal('')),
  expiry_date: z.string().optional().or(z.literal('')),
  supplier_id: z.string().uuid().optional().or(z.literal('')).nullable(),
});

export const stockExitSchema = z.object({
  product_id: z.string().uuid('Selecione um produto.'),
  quantity: z.coerce
    .number()
    .positive('A quantidade deve ser maior que zero.'),
  reason: z
    .string()
    .trim()
    .min(2, 'Informe o motivo da saída.')
    .max(160),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  movement_date: z.string().optional(),
  batch_id: z.string().uuid().optional().or(z.literal('')).nullable(),
  allow_expired_override: z.boolean().default(false),
});

export const stockAdjustmentSchema = z.object({
  product_id: z.string().uuid('Selecione um produto.'),
  new_quantity: z.coerce
    .number()
    .min(0, 'A quantidade não pode ser negativa.'),
  reason: z
    .string()
    .trim()
    .min(3, 'Informe o motivo detalhado do ajuste.')
    .max(160),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  movement_date: z.string().optional(),
  batch_id: z.string().uuid().optional().or(z.literal('')).nullable(),
  reference_movement_id: z.string().uuid().optional().or(z.literal('')).nullable(),
});

export type StockEntryInput = z.infer<typeof stockEntrySchema>;
export type StockExitInput = z.infer<typeof stockExitSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
