-- ============================================================================
-- Migration 0002: Row Level Security (RLS) e Trigger de Onboarding de Usuário
-- ============================================================================

-- Ativar RLS em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_movements ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Políticas: profiles
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver seu próprio perfil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Usuários podem inserir seu próprio perfil"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Usuários podem atualizar seu próprio perfil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- Políticas: app_settings
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver suas configurações"
  ON public.app_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar suas configurações"
  ON public.app_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas configurações"
  ON public.app_settings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: units
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver suas unidades"
  ON public.units FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar unidades"
  ON public.units FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas unidades"
  ON public.units FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir suas unidades"
  ON public.units FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: categories
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver suas categorias"
  ON public.categories FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar categorias"
  ON public.categories FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas categorias"
  ON public.categories FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir suas categorias"
  ON public.categories FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: suppliers
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver seus fornecedores"
  ON public.suppliers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar fornecedores"
  ON public.suppliers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus fornecedores"
  ON public.suppliers FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir seus fornecedores"
  ON public.suppliers FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: products
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver seus produtos"
  ON public.products FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar produtos"
  ON public.products FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus produtos"
  ON public.products FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir seus produtos"
  ON public.products FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: stock_batches
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver seus lotes"
  ON public.stock_batches FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar lotes"
  ON public.stock_batches FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus lotes"
  ON public.stock_batches FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir seus lotes"
  ON public.stock_batches FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Políticas: stock_movements (append-only: sem UPDATE ou DELETE)
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver suas movimentações"
  ON public.stock_movements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem registrar movimentações"
  ON public.stock_movements FOR INSERT
  WITH CHECK (auth.uid() = user_id AND auth.uid() = created_by);

-- ----------------------------------------------------------------------------
-- Políticas: batch_movements (append-only: sem UPDATE ou DELETE)
-- ----------------------------------------------------------------------------
CREATE POLICY "Usuários podem ver movimentações de lotes"
  ON public.batch_movements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem registrar movimentações de lotes"
  ON public.batch_movements FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Trigger de provisionamento automático ao criar usuário no Supabase Auth
-- Cria perfil, configurações padrão e unidades de medida padrão.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.app_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.units (user_id, code, name)
  VALUES
    (NEW.id, 'UN', 'Unidade'),
    (NEW.id, 'KG', 'Quilograma'),
    (NEW.id, 'G', 'Grama'),
    (NEW.id, 'L', 'Litro'),
    (NEW.id, 'ML', 'Mililitro'),
    (NEW.id, 'PCT', 'Pacote'),
    (NEW.id, 'CX', 'Caixa'),
    (NEW.id, 'FR', 'Frasco'),
    (NEW.id, 'POR', 'Porção')
  ON CONFLICT (user_id, code) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
