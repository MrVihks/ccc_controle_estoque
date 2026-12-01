'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus, Ruler, Save, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import type { AppSettings, Profile, Unit } from '@/types/database';
import {
  appSettingsSchema,
  profileSchema,
  unitSchema,
  type AppSettingsInput,
  type ProfileInput,
  type UnitInput,
} from '@/lib/validations/settings';
import {
  createUnitAction,
  toggleUnitStatusAction,
  updateAppSettingsAction,
  updateProfileAction,
} from '@/actions/settings';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveStatusBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function SettingsView({
  profile,
  settings,
  email,
  units,
}: {
  profile: Profile | null;
  settings: AppSettings | null;
  email: string;
  units: Unit[];
}) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'perfil' ? 'perfil' : 'regras';
  const [activeTab, setActiveTab] = useState(initialTab);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      crn: profile?.crn ?? '',
      clinic_name: profile?.clinic_name ?? '',
      phone: profile?.phone ?? '',
    },
  });

  const settingsForm = useForm<AppSettingsInput>({
    resolver: zodResolver(appSettingsSchema),
    defaultValues: {
      expiry_alert_days_critical: settings?.expiry_alert_days_critical ?? 7,
      expiry_alert_days_warning: settings?.expiry_alert_days_warning ?? 15,
      expiry_alert_days_notice: settings?.expiry_alert_days_notice ?? 30,
      allow_negative_stock: settings?.allow_negative_stock ?? false,
      allow_expired_consumption: settings?.allow_expired_consumption ?? false,
    },
  });

  const unitForm = useForm<UnitInput>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      code: '',
      name: '',
    },
  });

  async function onProfileSubmit(values: ProfileInput) {
    const res = await updateProfileAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar perfil.');
      return;
    }
    toast.success('Perfil atualizado com sucesso!');
  }

  async function onSettingsSubmit(values: AppSettingsInput) {
    const res = await updateAppSettingsAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao salvar configurações.');
      return;
    }
    toast.success('Regras de estoque e validade atualizadas!');
  }

  async function onUnitSubmit(values: UnitInput) {
    const res = await createUnitAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao adicionar unidade.');
      return;
    }
    toast.success('Unidade de medida adicionada!');
    unitForm.reset({ code: '', name: '' });
  }

  async function handleToggleUnit(unit: Unit) {
    const res = await toggleUnitStatusAction(unit.id, !unit.is_active);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar unidade.');
      return;
    }
    toast.success(
      unit.is_active ? 'Unidade desativada.' : 'Unidade reativada.'
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        description="Gerencie seu perfil profissional, prazos de alerta de validade e unidades de medida."
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="regras">
            <ShieldCheck className="h-4 w-4 mr-1.5" />
            Regras e Alertas
          </TabsTrigger>
          <TabsTrigger value="perfil">
            <User className="h-4 w-4 mr-1.5" />
            Meu Perfil
          </TabsTrigger>
          <TabsTrigger value="unidades">
            <Ruler className="h-4 w-4 mr-1.5" />
            Unidades de Medida
          </TabsTrigger>
        </TabsList>

        <TabsContent value="regras">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Alertas de validade e regras de movimentação</CardTitle>
              <CardDescription>
                Personalize os prazos de aviso de vencimento e controles de segurança operacional.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={settingsForm.handleSubmit(onSettingsSubmit)}
                className="space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="crit-days">Alerta crítico (dias)</Label>
                    <Input
                      id="crit-days"
                      type="number"
                      min={1}
                      {...settingsForm.register('expiry_alert_days_critical')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="warn-days">Alerta atenção (dias)</Label>
                    <Input
                      id="warn-days"
                      type="number"
                      min={2}
                      {...settingsForm.register('expiry_alert_days_warning')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="not-days">Alerta prévio (dias)</Label>
                    <Input
                      id="not-days"
                      type="number"
                      min={3}
                      {...settingsForm.register('expiry_alert_days_notice')}
                    />
                  </div>
                </div>
                {settingsForm.formState.errors.expiry_alert_days_notice && (
                  <p className="text-xs text-destructive">
                    {
                      settingsForm.formState.errors.expiry_alert_days_notice
                        .message
                    }
                  </p>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                    <div className="pr-4">
                      <p className="text-sm font-medium">
                        Permitir estoque negativo
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Quando desativado (recomendado), bloqueia saídas maiores que o saldo disponível.
                      </p>
                    </div>
                    <Switch
                      checked={settingsForm.watch('allow_negative_stock')}
                      onCheckedChange={(c) =>
                        settingsForm.setValue('allow_negative_stock', c)
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                    <div className="pr-4">
                      <p className="text-sm font-medium">
                        Permitir consumo automático de lotes vencidos
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Quando desativado (recomendado), a regra FEFO ignora lotes vencidos.
                      </p>
                    </div>
                    <Switch
                      checked={settingsForm.watch('allow_expired_consumption')}
                      onCheckedChange={(c) =>
                        settingsForm.setValue('allow_expired_consumption', c)
                      }
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={settingsForm.formState.isSubmitting}
                >
                  {settingsForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Salvar configurações
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="perfil">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Perfil Profissional</CardTitle>
              <CardDescription>
                Seus dados aparecem como responsável pelas movimentações registradas no histórico.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={profileForm.handleSubmit(onProfileSubmit)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label>E-mail de acesso</Label>
                  <Input disabled value={email} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Nome completo *</Label>
                  <Input
                    id="prof-name"
                    {...profileForm.register('full_name')}
                  />
                  {profileForm.formState.errors.full_name && (
                    <p className="text-xs text-destructive">
                      {profileForm.formState.errors.full_name.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-crn">CRN</Label>
                    <Input
                      id="prof-crn"
                      placeholder="Ex: CRN-3 12345"
                      {...profileForm.register('crn')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-phone">Telefone</Label>
                    <Input
                      id="prof-phone"
                      placeholder="(11) 99999-9999"
                      {...profileForm.register('phone')}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-clinic">Associação</Label>
                  <Input
                    id="prof-clinic"
                    placeholder="Nome da sua associação(CCC, Casa Cajuru, etc...)"
                    {...profileForm.register('clinic_name')}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={profileForm.formState.isSubmitting}
                >
                  {profileForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Salvar perfil
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="unidades">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Nova unidade de medida</CardTitle>
                <CardDescription>
                  Adicione novas unidades além das padrões (UN, KG, G, L, ML, PCT, CX, FR, POR).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={unitForm.handleSubmit(onUnitSubmit)}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="unit-code">Sigla *</Label>
                      <Input
                        id="unit-code"
                        placeholder="Ex: SCH"
                        {...unitForm.register('code')}
                      />
                      {unitForm.formState.errors.code && (
                        <p className="text-xs text-destructive">
                          {unitForm.formState.errors.code.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="unit-name">Nome *</Label>
                      <Input
                        id="unit-name"
                        placeholder="Ex: Sachê"
                        {...unitForm.register('name')}
                      />
                      {unitForm.formState.errors.name && (
                        <p className="text-xs text-destructive">
                          {unitForm.formState.errors.name.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={unitForm.formState.isSubmitting}
                  >
                    {unitForm.formState.isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Adicionar unidade
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Unidades cadastradas ({units.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {units.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold bg-secondary px-2 py-1 rounded">
                          {u.code}
                        </span>
                        <span className="text-sm font-medium">{u.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ActiveStatusBadge isActive={u.is_active} />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleUnit(u)}
                        >
                          {u.is_active ? 'Desativar' : 'Ativar'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
