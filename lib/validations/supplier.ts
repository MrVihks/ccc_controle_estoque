import { z } from 'zod';

export const supplierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do fornecedor deve ter pelo menos 2 caracteres.')
    .max(120, 'O nome pode ter no máximo 120 caracteres.'),
  trade_name: z.string().trim().max(120).optional().or(z.literal('')),
  document: z.string().trim().max(25).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z
    .string()
    .trim()
    .email('Informe um e-mail válido.')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(250).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
