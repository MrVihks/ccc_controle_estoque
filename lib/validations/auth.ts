import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Informe seu nome completo.'),
    crn: z.string().trim().max(30, 'CRN inválido.').optional().or(z.literal('')),
    clinicName: z.string().trim().max(120).optional().or(z.literal('')),
    email: z.string().trim().email('Informe um e-mail válido.'),
    password: z
      .string()
      .min(8, 'A senha deve ter no mínimo 8 caracteres.')
      .regex(/[A-Za-z]/, 'A senha deve conter ao menos uma letra.')
      .regex(/[0-9]/, 'A senha deve conter ao menos um número.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem.',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'A senha deve ter no mínimo 8 caracteres.')
      .regex(/[A-Za-z]/, 'A senha deve conter ao menos uma letra.')
      .regex(/[0-9]/, 'A senha deve conter ao menos um número.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem.',
    path: ['confirmPassword'],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
