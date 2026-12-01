import { Badge } from '@/components/ui/badge';
import type { MovementType } from '@/types/database';
import type { ExpiryStatus, ExpiryThresholds, StockStatus } from '@/types/domain';
import { getExpiryStatusLabel, getStockStatusLabel } from '@/lib/utils/stock';

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const variant =
    status === 'zero'
      ? 'destructive'
      : status === 'low'
        ? 'warning'
        : 'default';

  return <Badge variant={variant}>{getStockStatusLabel(status)}</Badge>;
}

export function ExpiryStatusBadge({
  status,
  daysRemaining,
  thresholds,
}: {
  status: ExpiryStatus;
  daysRemaining: number | null;
  thresholds?: ExpiryThresholds;
}) {
  const variant =
    status === 'expired'
      ? 'destructive'
      : status === 'critical'
        ? 'destructive'
        : status === 'warning'
          ? 'orange'
          : status === 'notice'
            ? 'warning'
            : status === 'valid'
              ? 'default'
              : 'muted';

  return (
    <Badge variant={variant}>
      {getExpiryStatusLabel(status, daysRemaining, thresholds)}
    </Badge>
  );
}

export function ActiveStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? 'default' : 'muted'}>
      {isActive ? 'Ativo' : 'Inativo'}
    </Badge>
  );
}

export function MovementTypeBadge({ type }: { type: MovementType }) {
  if (type === 'entry') {
    return <Badge variant="default">Entrada</Badge>;
  }
  if (type === 'exit') {
    return <Badge variant="orange">Saída</Badge>;
  }
  return <Badge variant="secondary">Ajuste</Badge>;
}
