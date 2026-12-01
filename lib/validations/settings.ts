import { z } from 'zod';

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'O nome completo deve ter pelo menos 2 caracteres.')
    .max(120),
  crn: z.string().trim().max(30).optional().or(z.literal('')),
  clinic_name: z.string().trim().max(120).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

export const appSettingsSchema = z
  .object({
    expiry_alert_days_critical: z.coerce
      .number()
      .int()
      .min(1, 'Mínimo de 1 dia.')
      .max(60),
    expiry_alert_days_warning: z.coerce
      .number()
      .int()
      .min(2, 'Mínimo de 2 dias.')
      .max(120),
    expiry_alert_days_notice: z.coerce
      .number()
      .int()
      .min(3, 'Mínimo de 3 dias.')
      .max(180),
    allow_negative_stock: z.boolean(),
    allow_expired_consumption: z.boolean(),
  })
  .refine(
    (data) =>
      data.expiry_alert_days_warning > data.expiry_alert_days_critical &&
      data.expiry_alert_days_notice > data.expiry_alert_days_warning,
    {
      message:
        'Os prazos de alerta devem ser crescentes (Crítico < Atenção < Aviso).',
      path: ['expiry_alert_days_notice'],
    }
  );

export const unitSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Informe a sigla da unidade.')
    .max(10, 'Máximo de 10 caracteres.')
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, 'Informe o nome da unidade.')
    .max(60),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type AppSettingsInput = z.infer<typeof appSettingsSchema>;
export type UnitInput = z.infer<typeof unitSchema>;
