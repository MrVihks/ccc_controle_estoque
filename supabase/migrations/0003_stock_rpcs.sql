-- ============================================================================
-- Migration 0003: Funções RPC Transacionais para Operações de Estoque e FEFO
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Criar produto com saldo inicial rastreado (opcional)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_product_with_initial_stock(
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_sku TEXT DEFAULT NULL,
  p_barcode TEXT DEFAULT NULL,
  p_category_id UUID DEFAULT NULL,
  p_unit_id UUID DEFAULT NULL,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_min_stock NUMERIC DEFAULT 0,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL,
  p_storage_location TEXT DEFAULT NULL,
  p_track_batches BOOLEAN DEFAULT true,
  p_is_active BOOLEAN DEFAULT true,
  p_initial_batch_code TEXT DEFAULT NULL,
  p_initial_expiry_date DATE DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product_id UUID;
  v_batch_id UUID;
  v_movement_id UUID;
  v_batch_code TEXT;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  IF p_initial_quantity < 0 THEN
    RAISE EXCEPTION 'A quantidade inicial não pode ser negativa.';
  END IF;

  IF p_min_stock < 0 THEN
    RAISE EXCEPTION 'O estoque mínimo não pode ser negativo.';
  END IF;

  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location,
    track_batches, is_active
  )
  VALUES (
    v_user_id,
    trim(p_name),
    NULLIF(trim(COALESCE(p_description, '')), ''),
    NULLIF(trim(COALESCE(p_sku, '')), ''),
    NULLIF(trim(COALESCE(p_barcode, '')), ''),
    p_category_id,
    p_unit_id,
    p_initial_quantity,
    p_min_stock,
    p_unit_cost,
    p_supplier_id,
    NULLIF(trim(COALESCE(p_storage_location, '')), ''),
    p_track_batches,
    p_is_active
  )
  RETURNING id INTO v_product_id;

  IF p_initial_quantity > 0 THEN
    INSERT INTO public.stock_movements (
      user_id, product_id, movement_type, quantity, quantity_delta,
      previous_quantity, new_quantity, movement_date, reason, notes,
      unit_cost, created_by
    )
    VALUES (
      v_user_id, v_product_id, 'entry', p_initial_quantity, p_initial_quantity,
      0, p_initial_quantity, now(), 'Saldo inicial de cadastro',
      'Registro automático na criação do produto',
      p_unit_cost, v_user_id
    )
    RETURNING id INTO v_movement_id;

    IF p_track_batches OR NULLIF(trim(COALESCE(p_initial_batch_code, '')), '') IS NOT NULL OR p_initial_expiry_date IS NOT NULL THEN
      v_batch_code := COALESCE(
        NULLIF(trim(COALESCE(p_initial_batch_code, '')), ''),
        'LOTE-INICIAL-' || to_char(v_today, 'YYYYMMDD')
      );

      INSERT INTO public.stock_batches (
        user_id, product_id, batch_code, initial_quantity, current_quantity,
        entry_date, expiry_date, supplier_id, acquisition_cost, notes
      )
      VALUES (
        v_user_id, v_product_id, v_batch_code, p_initial_quantity, p_initial_quantity,
        v_today, p_initial_expiry_date, p_supplier_id, p_unit_cost,
        'Lote criado no cadastro inicial do produto'
      )
      RETURNING id INTO v_batch_id;

      INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
      VALUES (v_user_id, v_movement_id, v_batch_id, p_initial_quantity);
    END IF;
  END IF;

  RETURN v_product_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Registrar entrada de estoque (atômica com criação/atualização de lote)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_stock_entry(
  p_product_id UUID,
  p_quantity NUMERIC,
  p_reason TEXT DEFAULT 'Compra / Reposição',
  p_notes TEXT DEFAULT NULL,
  p_movement_date TIMESTAMPTZ DEFAULT now(),
  p_unit_cost NUMERIC DEFAULT NULL,
  p_batch_code TEXT DEFAULT NULL,
  p_expiry_date DATE DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product RECORD;
  v_prev_qty NUMERIC;
  v_new_qty NUMERIC;
  v_movement_id UUID;
  v_batch_id UUID;
  v_batch_code TEXT;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'A quantidade de entrada deve ser maior que zero.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado ou sem permissão.';
  END IF;

  v_prev_qty := v_product.current_quantity;
  v_new_qty := v_prev_qty + p_quantity;

  UPDATE public.products
  SET
    current_quantity = v_new_qty,
    unit_cost = COALESCE(p_unit_cost, unit_cost)
  WHERE id = p_product_id;

  INSERT INTO public.stock_movements (
    user_id, product_id, movement_type, quantity, quantity_delta,
    previous_quantity, new_quantity, movement_date, reason, notes,
    unit_cost, created_by
  )
  VALUES (
    v_user_id,
    p_product_id,
    'entry',
    p_quantity,
    p_quantity,
    v_prev_qty,
    v_new_qty,
    COALESCE(p_movement_date, now()),
    COALESCE(NULLIF(trim(p_reason), ''), 'Entrada de estoque'),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    COALESCE(p_unit_cost, v_product.unit_cost),
    v_user_id
  )
  RETURNING id INTO v_movement_id;

  v_batch_code := NULLIF(trim(COALESCE(p_batch_code, '')), '');

  IF v_product.track_batches OR v_batch_code IS NOT NULL OR p_expiry_date IS NOT NULL THEN
    IF v_batch_code IS NULL THEN
      v_batch_code := 'LOTE-' || to_char(COALESCE(p_movement_date, now()) AT TIME ZONE 'America/Sao_Paulo', 'YYYYMMDD-HH24MISS');
    END IF;

    SELECT id INTO v_batch_id
    FROM public.stock_batches
    WHERE user_id = v_user_id AND product_id = p_product_id AND batch_code = v_batch_code
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.stock_batches
      SET
        initial_quantity = initial_quantity + p_quantity,
        current_quantity = current_quantity + p_quantity,
        expiry_date = COALESCE(p_expiry_date, expiry_date),
        supplier_id = COALESCE(p_supplier_id, supplier_id),
        acquisition_cost = COALESCE(p_unit_cost, acquisition_cost),
        is_active = true
      WHERE id = v_batch_id;
    ELSE
      INSERT INTO public.stock_batches (
        user_id, product_id, batch_code, initial_quantity, current_quantity,
        entry_date, expiry_date, supplier_id, acquisition_cost, notes
      )
      VALUES (
        v_user_id,
        p_product_id,
        v_batch_code,
        p_quantity,
        p_quantity,
        COALESCE((p_movement_date AT TIME ZONE 'America/Sao_Paulo')::date, v_today),
        p_expiry_date,
        COALESCE(p_supplier_id, v_product.supplier_id),
        COALESCE(p_unit_cost, v_product.unit_cost),
        NULLIF(trim(COALESCE(p_notes, '')), '')
      )
      RETURNING id INTO v_batch_id;
    END IF;

    INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
    VALUES (v_user_id, v_movement_id, v_batch_id, p_quantity);
  END IF;

  RETURN v_movement_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Registrar saída de estoque com regra FEFO (First Expired, First Out)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_stock_exit(
  p_product_id UUID,
  p_quantity NUMERIC,
  p_reason TEXT DEFAULT 'Consumo / Atendimento',
  p_notes TEXT DEFAULT NULL,
  p_movement_date TIMESTAMPTZ DEFAULT now(),
  p_batch_id UUID DEFAULT NULL,
  p_allow_expired_override BOOLEAN DEFAULT false
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product RECORD;
  v_settings RECORD;
  v_batch RECORD;
  v_prev_qty NUMERIC;
  v_new_qty NUMERIC;
  v_movement_id UUID;
  v_remaining NUMERIC;
  v_deduct NUMERIC;
  v_total_batches_qty NUMERIC := 0;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_allow_expired BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'A quantidade de saída deve ser maior que zero.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado ou sem permissão.';
  END IF;

  SELECT * INTO v_settings
  FROM public.app_settings
  WHERE user_id = v_user_id;

  v_allow_expired := COALESCE(p_allow_expired_override, false) OR COALESCE(v_settings.allow_expired_consumption, false);

  IF NOT COALESCE(v_settings.allow_negative_stock, false) AND v_product.current_quantity < p_quantity THEN
    RAISE EXCEPTION 'Estoque insuficiente para "%". Disponível: %, solicitado: %.',
      v_product.name, v_product.current_quantity, p_quantity;
  END IF;

  v_prev_qty := v_product.current_quantity;
  v_new_qty := v_prev_qty - p_quantity;

  -- Criar movimentação principal primeiro para obter v_movement_id
  INSERT INTO public.stock_movements (
    user_id, product_id, movement_type, quantity, quantity_delta,
    previous_quantity, new_quantity, movement_date, reason, notes,
    unit_cost, created_by
  )
  VALUES (
    v_user_id,
    p_product_id,
    'exit',
    p_quantity,
    -p_quantity,
    v_prev_qty,
    v_new_qty,
    COALESCE(p_movement_date, now()),
    COALESCE(NULLIF(trim(p_reason), ''), 'Saída de estoque'),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    v_product.unit_cost,
    v_user_id
  )
  RETURNING id INTO v_movement_id;

  -- Se um lote específico foi informado
  IF p_batch_id IS NOT NULL THEN
    SELECT * INTO v_batch
    FROM public.stock_batches
    WHERE id = p_batch_id AND product_id = p_product_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Lote informado não encontrado para este produto.';
    END IF;

    IF NOT v_allow_expired AND v_batch.expiry_date IS NOT NULL AND v_batch.expiry_date < v_today THEN
      RAISE EXCEPTION 'O lote "%" está vencido (%). Consumo bloqueado pelas regras de validade.',
        v_batch.batch_code, to_char(v_batch.expiry_date, 'DD/MM/YYYY');
    END IF;

    IF v_batch.current_quantity < p_quantity THEN
      RAISE EXCEPTION 'Saldo insuficiente no lote "%". Disponível no lote: %.',
        v_batch.batch_code, v_batch.current_quantity;
    END IF;

    UPDATE public.stock_batches
    SET current_quantity = current_quantity - p_quantity
    WHERE id = v_batch.id;

    INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
    VALUES (v_user_id, v_movement_id, v_batch.id, -p_quantity);

  ELSE
    -- Verifica se o produto possui lotes ativos com saldo
    SELECT COALESCE(SUM(current_quantity), 0) INTO v_total_batches_qty
    FROM public.stock_batches
    WHERE product_id = p_product_id AND user_id = v_user_id AND is_active = true AND current_quantity > 0;

    IF v_total_batches_qty > 0 THEN
      v_remaining := p_quantity;

      -- Alocação automática FEFO: menor expiry_date primeiro (nulos por último), depois menor entry_date
      FOR v_batch IN
        SELECT *
        FROM public.stock_batches
        WHERE product_id = p_product_id
          AND user_id = v_user_id
          AND is_active = true
          AND current_quantity > 0
          AND (v_allow_expired OR expiry_date IS NULL OR expiry_date >= v_today)
        ORDER BY expiry_date ASC NULLS LAST, entry_date ASC, created_at ASC
        FOR UPDATE
      LOOP
        EXIT WHEN v_remaining <= 0;

        v_deduct := LEAST(v_batch.current_quantity, v_remaining);

        UPDATE public.stock_batches
        SET current_quantity = current_quantity - v_deduct
        WHERE id = v_batch.id;

        INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
        VALUES (v_user_id, v_movement_id, v_batch.id, -v_deduct);

        v_remaining := v_remaining - v_deduct;
      END LOOP;

      IF v_remaining > 0 AND NOT COALESCE(v_settings.allow_negative_stock, false) THEN
        RAISE EXCEPTION 'Não há saldo suficiente em lotes válidos (dentro da validade) para atender a saída de % unidades.',
          p_quantity;
      END IF;
    END IF;
  END IF;

  UPDATE public.products
  SET current_quantity = v_new_qty
  WHERE id = p_product_id;

  RETURN v_movement_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Registrar ajuste de estoque (inventário, perda, correção com rastreabilidade)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_stock_adjustment(
  p_product_id UUID,
  p_new_quantity NUMERIC,
  p_reason TEXT,
  p_notes TEXT DEFAULT NULL,
  p_movement_date TIMESTAMPTZ DEFAULT now(),
  p_batch_id UUID DEFAULT NULL,
  p_reference_movement_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product RECORD;
  v_settings RECORD;
  v_batch RECORD;
  v_prev_qty NUMERIC;
  v_target_product_qty NUMERIC;
  v_delta NUMERIC;
  v_movement_id UUID;
  v_remaining NUMERIC;
  v_deduct NUMERIC;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_batch_code TEXT;
  v_new_batch_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  IF p_new_quantity IS NULL THEN
    RAISE EXCEPTION 'Informe a nova quantidade.';
  END IF;

  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'O motivo do ajuste é obrigatório.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado ou sem permissão.';
  END IF;

  SELECT * INTO v_settings
  FROM public.app_settings
  WHERE user_id = v_user_id;

  v_prev_qty := v_product.current_quantity;

  -- Caso o ajuste seja específico de um lote, p_new_quantity representa a nova quantidade do lote
  IF p_batch_id IS NOT NULL THEN
    IF p_new_quantity < 0 THEN
      RAISE EXCEPTION 'A quantidade de um lote não pode ser negativa.';
    END IF;

    SELECT * INTO v_batch
    FROM public.stock_batches
    WHERE id = p_batch_id AND product_id = p_product_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Lote não encontrado para este produto.';
    END IF;

    v_delta := p_new_quantity - v_batch.current_quantity;
    IF v_delta = 0 THEN
      RAISE EXCEPTION 'A nova quantidade do lote é igual à quantidade atual.';
    END IF;

    v_target_product_qty := v_prev_qty + v_delta;

    IF v_target_product_qty < 0 AND NOT COALESCE(v_settings.allow_negative_stock, false) THEN
      RAISE EXCEPTION 'O ajuste resultaria em estoque total negativo.';
    END IF;

    UPDATE public.stock_batches
    SET current_quantity = p_new_quantity
    WHERE id = v_batch.id;

    UPDATE public.products
    SET current_quantity = v_target_product_qty
    WHERE id = p_product_id;

    INSERT INTO public.stock_movements (
      user_id, product_id, movement_type, quantity, quantity_delta,
      previous_quantity, new_quantity, movement_date, reason, notes,
      unit_cost, reference_movement_id, created_by
    )
    VALUES (
      v_user_id, p_product_id, 'adjustment', abs(v_delta), v_delta,
      v_prev_qty, v_target_product_qty, COALESCE(p_movement_date, now()),
      trim(p_reason), NULLIF(trim(COALESCE(p_notes, '')), ''),
      v_product.unit_cost, p_reference_movement_id, v_user_id
    )
    RETURNING id INTO v_movement_id;

    INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
    VALUES (v_user_id, v_movement_id, v_batch.id, v_delta);

    RETURN v_movement_id;
  END IF;

  -- Ajuste geral no produto
  IF p_new_quantity < 0 AND NOT COALESCE(v_settings.allow_negative_stock, false) THEN
    RAISE EXCEPTION 'A nova quantidade não pode ser negativa.';
  END IF;

  v_delta := p_new_quantity - v_prev_qty;
  IF v_delta = 0 THEN
    RAISE EXCEPTION 'A nova quantidade é igual à quantidade atual.';
  END IF;

  UPDATE public.products
  SET current_quantity = p_new_quantity
  WHERE id = p_product_id;

  INSERT INTO public.stock_movements (
    user_id, product_id, movement_type, quantity, quantity_delta,
    previous_quantity, new_quantity, movement_date, reason, notes,
    unit_cost, reference_movement_id, created_by
  )
  VALUES (
    v_user_id, p_product_id, 'adjustment', abs(v_delta), v_delta,
    v_prev_qty, p_new_quantity, COALESCE(p_movement_date, now()),
    trim(p_reason), NULLIF(trim(COALESCE(p_notes, '')), ''),
    v_product.unit_cost, p_reference_movement_id, v_user_id
  )
  RETURNING id INTO v_movement_id;

  -- Sincronizar lotes caso existam
  IF v_delta < 0 THEN
    v_remaining := abs(v_delta);
    FOR v_batch IN
      SELECT *
      FROM public.stock_batches
      WHERE product_id = p_product_id AND user_id = v_user_id AND current_quantity > 0
      ORDER BY expiry_date ASC NULLS LAST, entry_date ASC, created_at ASC
      FOR UPDATE
    LOOP
      EXIT WHEN v_remaining <= 0;
      v_deduct := LEAST(v_batch.current_quantity, v_remaining);
      UPDATE public.stock_batches
      SET current_quantity = current_quantity - v_deduct
      WHERE id = v_batch.id;
      INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
      VALUES (v_user_id, v_movement_id, v_batch.id, -v_deduct);
      v_remaining := v_remaining - v_deduct;
    END LOOP;
  ELSIF v_delta > 0 AND v_product.track_batches THEN
    v_batch_code := 'AJUSTE-' || to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYYMMDD-HH24MISS');
    INSERT INTO public.stock_batches (
      user_id, product_id, batch_code, initial_quantity, current_quantity,
      entry_date, supplier_id, acquisition_cost, notes
    )
    VALUES (
      v_user_id, p_product_id, v_batch_code, v_delta, v_delta,
      v_today, v_product.supplier_id, v_product.unit_cost,
      'Lote gerado por ajuste positivo de estoque: ' || trim(p_reason)
    )
    RETURNING id INTO v_new_batch_id;

    INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta)
    VALUES (v_user_id, v_movement_id, v_new_batch_id, v_delta);
  END IF;

  RETURN v_movement_id;
END;
$$;
