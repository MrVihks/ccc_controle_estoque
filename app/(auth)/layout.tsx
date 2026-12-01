import { Leaf } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f4f9f5] via-background to-[#eaf4ed] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
          <Leaf className="h-5 w-5" />
        </div>
        <div>
          <span className="text-xl font-bold tracking-tight text-foreground">
            ECD Estoque
          </span>
          <p className="text-xs text-muted-foreground">
            Gestão de estoque e validades para o Grupo ECD
          </p>
        </div>
      </div>

      <div className="w-full max-w-md">{children}</div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Controle preciso de insumos, suplementos, lotes e validades (FEFO).
      </p>
    </div>
  );
}
