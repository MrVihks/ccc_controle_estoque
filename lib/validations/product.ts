import { z } from 'zod';

const optionalNumber = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().min(0, 'O valor não pode ser negativo.').nullable());

export const productCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do produto deve ter pelo menos 2 caracteres.')
    .max(140, 'O nome pode ter no máximo 140 caracteres.'),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  sku: z.string().trim().max(60).optional().or(z.literal('')),
  barcode: z.string().trim().max(60).optional().or(z.literal('')),
  category_id: z.string().uuid('Selecione uma categoria válida.'),
  unit_id: z.string().uuid('Selecione uma unidade de medida válida.'),
  initial_quantity: z.coerce
    .number()
    .min(0, 'A quantidade inicial não pode ser negativa.')
    .default(0),
  min_stock: z.coerce
    .number()
    .min(0, 'O estoque mínimo não pode ser negativo.')
    .default(0),
  unit_cost: optionalNumber.optional(),
  supplier_id: z.string().uuid().optional().or(z.literal('')).nullable(),
  storage_location: z.string().trim().max(120).optional().or(z.literal('')),
  track_batches: z.boolean().default(true),
  is_active: z.boolean().default(true),
  initial_batch_code: z.string().trim().max(80).optional().or(z.literal('')),
  initial_expiry_date: z.string().optional().or(z.literal('')),
});

export const productUpdateSchema = productCreateSchema.omit({
  initial_quantity: true,
  initial_batch_code: true,
  initial_expiry_date: true,
});

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
