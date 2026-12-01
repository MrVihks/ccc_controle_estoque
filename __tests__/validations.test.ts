import { describe, expect, it } from 'vitest';
import {
  stockAdjustmentSchema,
  stockEntrySchema,
  stockExitSchema,
} from '@/lib/validations/movement';
import { productCreateSchema } from '@/lib/validations/product';
import { appSettingsSchema } from '@/lib/validations/settings';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('Validações Zod de estoque e movimentações', () => {
  it('rejeita entrada com quantidade zero ou negativa', () => {
    const res = stockEntrySchema.safeParse({
      product_id: UUID,
      quantity: 0,
      reason: 'Compra',
    });
    expect(res.success).toBe(false);
  });

  it('aceita saída válida com lote opcional', () => {
    const res = stockExitSchema.safeParse({
      product_id: UUID,
      quantity: 1.5,
      reason: 'Atendimento clínico',
      batch_id: '',
      allow_expired_override: false,
    });
    expect(res.success).toBe(true);
  });

  it('exige motivo detalhado e quantidade não negativa no ajuste', () => {
    expect(
      stockAdjustmentSchema.safeParse({
        product_id: UUID,
        new_quantity: -1,
        reason: 'Inventário',
      }).success
    ).toBe(false);

    expect(
      stockAdjustmentSchema.safeParse({
        product_id: UUID,
        new_quantity: 5,
        reason: 'OK',
      }).success
    ).toBe(false);

    expect(
      stockAdjustmentSchema.safeParse({
        product_id: UUID,
        new_quantity: 5,
        reason: 'Conferência de inventário',
      }).success
    ).toBe(true);
  });

  it('valida cadastro de produto com campos obrigatórios e opcionais', () => {
    const res = productCreateSchema.safeParse({
      name: 'Aveia em Flocos',
      category_id: UUID,
      unit_id: UUID,
      initial_quantity: 5,
      min_stock: 2,
      unit_cost: '',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.unit_cost).toBeNull();
    }
  });

  it('exige ordem crescente nos prazos de alerta de validade', () => {
    const invalid = appSettingsSchema.safeParse({
      expiry_alert_days_critical: 15,
      expiry_alert_days_warning: 10,
      expiry_alert_days_notice: 30,
      allow_negative_stock: false,
      allow_expired_consumption: false,
    });
    expect(invalid.success).toBe(false);

    const valid = appSettingsSchema.safeParse({
      expiry_alert_days_critical: 7,
      expiry_alert_days_warning: 15,
      expiry_alert_days_notice: 30,
      allow_negative_stock: false,
      allow_expired_consumption: false,
    });
    expect(valid.success).toBe(true);
  });
});
