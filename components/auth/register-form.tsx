'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { registerSchema, type RegisterInput } from '@/lib/validations/auth';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export function RegisterForm({ isSupabaseConfigured }: { isSupabaseConfigured: boolean }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      crn: '',
      clinicName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values: RegisterInput) {
    setServerError(null);
    if (!isSupabaseConfigured) {
      setServerError(
        'Configure o Supabase no arquivo .env.local antes de criar uma conta.'
      );
      return;
    }

    try {
      const supabase = createClient();
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || window.location.origin;

      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          emailRedirectTo: `${appUrl}/auth/callback?next=/`,
          data: {
            full_name: values.fullName,
            crn: values.crn || null,
            clinic_name: values.clinicName || null,
          },
        },
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      if (data.session) {
        // Atualizar dados extras no perfil recém-provisionado pelo trigger
        await supabase
          .from('profiles')
          .update({
            full_name: values.fullName,
            crn: values.crn || null,
            clinic_name: values.clinicName || null,
          })
          .eq('id', data.session.user.id);

        toast.success('Conta criada com sucesso!');
        router.push('/');
        router.refresh();
        return;
      }

      setConfirmationEmail(values.email);
      toast.success('Cadastro realizado! Verifique seu e-mail para confirmar.');
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Erro ao criar conta.'
      );
    }
  }

  if (confirmationEmail) {
    return (
      <Card className="shadow-sm">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-primary">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Verifique seu e-mail</CardTitle>
          <CardDescription>
            Enviamos um link de confirmação para{' '}
            <strong className="text-foreground">{confirmationEmail}</strong>.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Voltar para o login</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">Criar conta profissional</CardTitle>
        <CardDescription>
          Cadastre seu acesso para iniciar o controle do seu estoque.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          {serverError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fullName">Nome completo *</Label>
            <Input
              id="fullName"
              placeholder="Dra. Júlia Mendes"
              {...register('fullName')}
            />
            {errors.fullName && (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="crn">CRN (opcional)</Label>
              <Input id="crn" placeholder="CRN-3 12345" {...register('crn')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="clinicName">Consultório / Clínica</Label>
              <Input
                id="clinicName"
                placeholder="Espaço NutriVida"
                {...register('clinicName')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail *</Label>
            <Input
              id="email"
              type="email"
              placeholder="dra.julia@clinica.com.br"
              autoComplete="email"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha *</Label>
              <Input
                id="password"
                type="password"
                placeholder="Mín. 8 caracteres"
                autoComplete="new-password"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirmar senha *</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Repita a senha"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-destructive">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Criar conta
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Já possui uma conta?{' '}
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              Fazer login
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
