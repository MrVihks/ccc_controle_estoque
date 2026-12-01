import { z } from 'zod';

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome da categoria deve ter pelo menos 2 caracteres.')
    .max(80, 'O nome da categoria pode ter no máximo 80 caracteres.'),
  description: z
    .string()
    .trim()
    .max(300, 'A descrição pode ter no máximo 300 caracteres.')
    .optional()
    .or(z.literal('')),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Selecione uma cor hexadecimal válida.')
    .default('#16a34a'),
  is_active: z.boolean().default(true),
});

export type CategoryInput = z.infer<typeof categorySchema>;
