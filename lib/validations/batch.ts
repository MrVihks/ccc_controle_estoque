import { z } from 'zod';

const optionalCost = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().min(0, 'O custo não pode ser negativo.').nullable());

export const batchUpdateSchema = z.object({
  batch_code: z
    .string()
    .trim()
    .min(1, 'Informe o código do lote.')
    .max(80),
  expiry_date: z.string().optional().or(z.literal('')).nullable(),
  supplier_id: z.string().uuid().optional().or(z.literal('')).nullable(),
  acquisition_cost: optionalCost.optional(),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export type BatchUpdateInput = z.infer<typeof batchUpdateSchema>;
