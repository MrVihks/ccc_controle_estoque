-- ============================================================================
-- Seed de Demonstração (APENAS DESENVOLVIMENTO / DEMONSTRAÇÃO)
-- Nunca execute este arquivo em ambiente de produção com dados reais.
-- Requer que ao menos um usuário já tenha sido criado em auth.users.
-- ============================================================================

DO $$
DECLARE
  v_user_id UUID;
  v_cat_alimentos UUID;
  v_cat_suplementos UUID;
  v_cat_chas UUID;
  v_cat_embalagens UUID;
  v_cat_materiais UUID;

  v_sup_natural UUID;
  v_sup_suple UUID;
  v_sup_emb UUID;

  v_unit_kg UUID;
  v_unit_g UUID;
  v_unit_un UUID;
  v_unit_pct UUID;
  v_unit_fr UUID;
  v_unit_cx UUID;

  v_prod_aveia UUID;
  v_prod_chia UUID;
  v_prod_linhaca UUID;
  v_prod_whey UUID;
  v_prod_pasta UUID;
  v_prod_castanha UUID;
  v_prod_cha UUID;
  v_prod_farinha UUID;
  v_prod_omega UUID;
  v_prod_embalagem UUID;
  v_prod_copo UUID;

  v_batch_1 UUID;
  v_batch_2 UUID;
  v_batch_3 UUID;
  v_mov_id UUID;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT id INTO v_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum usuário encontrado em auth.users. Crie uma conta primeiro via tela de cadastro ou Supabase Auth.';
  END IF;

  -- Evitar duplicação caso já existam categorias cadastradas para o usuário
  IF EXISTS (SELECT 1 FROM public.categories WHERE user_id = v_user_id) THEN
    RAISE NOTICE 'Dados já existem para o usuário %. Seed ignorado.', v_user_id;
    RETURN;
  END IF;

  -- Buscar unidades criadas pelo trigger
  SELECT id INTO v_unit_kg FROM public.units WHERE user_id = v_user_id AND code = 'KG';
  SELECT id INTO v_unit_g FROM public.units WHERE user_id = v_user_id AND code = 'G';
  SELECT id INTO v_unit_un FROM public.units WHERE user_id = v_user_id AND code = 'UN';
  SELECT id INTO v_unit_pct FROM public.units WHERE user_id = v_user_id AND code = 'PCT';
  SELECT id INTO v_unit_fr FROM public.units WHERE user_id = v_user_id AND code = 'FR';
  SELECT id INTO v_unit_cx FROM public.units WHERE user_id = v_user_id AND code = 'CX';

  -- Categorias
  INSERT INTO public.categories (user_id, name, description, color)
  VALUES (v_user_id, 'Alimentos Funcionais', 'Grãos, sementes, farinhas e pastas naturais', '#16a34a')
  RETURNING id INTO v_cat_alimentos;

  INSERT INTO public.categories (user_id, name, description, color)
  VALUES (v_user_id, 'Suplementos', 'Proteínas, vitaminas, minerais e ácidos graxos', '#0d9488')
  RETURNING id INTO v_cat_suplementos;

  INSERT INTO public.categories (user_id, name, description, color)
  VALUES (v_user_id, 'Chás e Infusões', 'Ervas secas, sachês e compostos fitoterápicos', '#65a30d')
  RETURNING id INTO v_cat_chas;

  INSERT INTO public.categories (user_id, name, description, color)
  VALUES (v_user_id, 'Embalagens', 'Potes, sacos kraft, zip-lock e etiquetas', '#ca8a04')
  RETURNING id INTO v_cat_embalagens;

  INSERT INTO public.categories (user_id, name, description, color)
  VALUES (v_user_id, 'Materiais de Atendimento', 'Insumos descartáveis e materiais de consultório', '#0284c7')
  RETURNING id INTO v_cat_materiais;

  -- Fornecedores
  INSERT INTO public.suppliers (user_id, name, trade_name, document, phone, email, address, notes)
  VALUES (
    v_user_id, 'Distribuidora Vida Natural Ltda', 'Vida Natural Atacado',
    '12.345.678/0001-90', '(11) 98765-4321', 'pedidos@vidanatural.exemplo.com',
    'Rua das Palmeiras, 420 - São Paulo/SP', 'Entrega às terças e quintas'
  )
  RETURNING id INTO v_sup_natural;

  INSERT INTO public.suppliers (user_id, name, trade_name, document, phone, email, address, notes)
  VALUES (
    v_user_id, 'NutriPro Suplementação S.A.', 'NutriPro Brasil',
    '98.765.432/0001-10', '(11) 91234-5678', 'contato@nutripro.exemplo.com',
    'Av. Paulista, 1500 - São Paulo/SP', 'Pedido mínimo R$ 500,00'
  )
  RETURNING id INTO v_sup_suple;

  INSERT INTO public.suppliers (user_id, name, trade_name, document, phone, email, address, notes)
  VALUES (
    v_user_id, 'EcoPack Embalagens Sustentáveis', 'EcoPack',
    '45.678.912/0001-55', '(11) 99887-7665', 'vendas@ecopack.exemplo.com',
    'Rua Augusta, 890 - São Paulo/SP', 'Embalagens livres de BPA'
  )
  RETURNING id INTO v_sup_emb;

  -- Produtos
  -- 1. Aveia em Flocos Finos (Estoque normal, múltiplos lotes, 1 próximo de vencer em 12 dias)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Aveia em Flocos Finos Orgânica', 'Aveia integral sem glúten para receitas e degustação',
    'NUT-001', '7891000000011', v_cat_alimentos, v_unit_kg,
    12.500, 4.000, 18.90, v_sup_natural, 'Armário A - Prateleira 1', true
  ) RETURNING id INTO v_prod_aveia;

  -- 2. Semente de Chia (Estoque baixo)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Semente de Chia Premium', 'Semente selecionada para preparo de pudins e amostras',
    'NUT-002', '7891000000028', v_cat_alimentos, v_unit_kg,
    1.500, 2.000, 42.50, v_sup_natural, 'Armário A - Prateleira 2', true
  ) RETURNING id INTO v_prod_chia;

  -- 3. Linhaça Dourada Triturada (Lote vencido!)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Linhaça Dourada Triturada', 'Farinha de linhaça dourada estabilizada',
    'NUT-003', '7891000000035', v_cat_alimentos, v_unit_pct,
    4.000, 3.000, 14.00, v_sup_natural, 'Armário A - Prateleira 2', true
  ) RETURNING id INTO v_prod_linhaca;

  -- 4. Whey Protein Isolado (Normal, múltiplos lotes - 1 vence em 5 dias)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Whey Protein Isolado Baunilha 900g', 'Proteína isolada para protocolos clínicos e esportivos',
    'SUP-001', '7892000000018', v_cat_suplementos, v_unit_fr,
    8.000, 3.000, 189.00, v_sup_suple, 'Estante Suplementos - Nível 1', true
  ) RETURNING id INTO v_prod_whey;

  -- 5. Pasta de Amendoim Integral (Estoque zerado)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Pasta de Amendoim Integral 500g', 'Sem adição de açúcar',
    'NUT-004', '7891000000042', v_cat_alimentos, v_unit_fr,
    0.000, 4.000, 22.90, v_sup_natural, 'Armário B - Prateleira 1', true
  ) RETURNING id INTO v_prod_pasta;

  -- 6. Castanha-do-Pará (Normal, vence em 24 dias)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Castanha-do-Pará Inteira', 'Rica em selênio - uso em kits de pacientes',
    'NUT-005', '7891000000059', v_cat_alimentos, v_unit_kg,
    5.000, 2.000, 78.00, v_sup_natural, 'Refrigeração - Gaveta 2', true
  ) RETURNING id INTO v_prod_castanha;

  -- 7. Chá Verde Sencha (Estoque baixo)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Chá Verde Sencha Folhas', 'Infusão antioxidante para consultório',
    'CHA-001', '7893000000015', v_cat_chas, v_unit_pct,
    2.000, 5.000, 26.00, v_sup_natural, 'Armário Chás', true
  ) RETURNING id INTO v_prod_cha;

  -- 8. Farinha de Amêndoas (Normal)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Farinha de Amêndoas Finíssima', 'Base low-carb para oficinas culinárias',
    'NUT-006', '7891000000066', v_cat_alimentos, v_unit_kg,
    6.000, 2.500, 64.00, v_sup_natural, 'Refrigeração - Gaveta 1', true
  ) RETURNING id INTO v_prod_farinha;

  -- 9. Ômega 3 Ultra EPA/DHA (Normal)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Ômega 3 Concentrado 120 cáps.', 'Certificação IFOS para protocolo anti-inflamatório',
    'SUP-002', '7892000000025', v_cat_suplementos, v_unit_fr,
    14.000, 5.000, 89.90, v_sup_suple, 'Estante Suplementos - Nível 2', true
  ) RETURNING id INTO v_prod_omega;

  -- 10. Saquinhos Zip-Lock Kraft 100g (Sem validade)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Embalagem Zip-Lock Kraft 100g', 'Embalagem para entrega de amostras nutricionais',
    'EMB-001', NULL, v_cat_embalagens, v_unit_un,
    250.000, 100.000, 0.85, v_sup_emb, 'Gaveteiro Recepção', false
  ) RETURNING id INTO v_prod_embalagem;

  -- 11. Copos Descartáveis Biodegradáveis 180ml (Estoque baixo)
  INSERT INTO public.products (
    user_id, name, description, sku, barcode, category_id, unit_id,
    current_quantity, min_stock, unit_cost, supplier_id, storage_location, track_batches
  ) VALUES (
    v_user_id, 'Copo Biodegradável 180ml (Cx 100un)', 'Uso em degustações e hidratação no consultório',
    'MAT-001', NULL, v_cat_materiais, v_unit_cx,
    1.000, 3.000, 24.00, v_sup_emb, 'Copa / Apoio', false
  ) RETURNING id INTO v_prod_copo;

  -- Lotes
  -- Aveia (2 lotes: um vence em 12 dias, outro em 120 dias)
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_aveia, 'AVE-2026-A', 5.000, 4.500, v_today - 45, v_today + 12, v_sup_natural, 18.90)
  RETURNING id INTO v_batch_1;

  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_aveia, 'AVE-2026-B', 8.000, 8.000, v_today - 10, v_today + 120, v_sup_natural, 18.90)
  RETURNING id INTO v_batch_2;

  -- Chia
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_chia, 'CHI-2026-01', 3.000, 1.500, v_today - 30, v_today + 95, v_sup_natural, 42.50);

  -- Linhaça (1 lote vencido há 8 dias, 1 lote válido)
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_linhaca, 'LIN-2025-99', 2.000, 1.000, v_today - 180, v_today - 8, v_sup_natural, 14.00);

  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_linhaca, 'LIN-2026-02', 3.000, 3.000, v_today - 20, v_today + 75, v_sup_natural, 14.00);

  -- Whey (1 lote crítico vence em 5 dias, 1 lote vence em 210 dias)
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_whey, 'WHY-2601', 4.000, 2.000, v_today - 60, v_today + 5, v_sup_suple, 189.00)
  RETURNING id INTO v_batch_3;

  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_whey, 'WHY-2608', 6.000, 6.000, v_today - 12, v_today + 210, v_sup_suple, 189.00);

  -- Castanha (vence em 24 dias)
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_castanha, 'CAS-2603', 5.000, 5.000, v_today - 25, v_today + 24, v_sup_natural, 78.00);

  -- Chá
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_cha, 'CHA-2604', 5.000, 2.000, v_today - 40, v_today + 160, v_sup_natural, 26.00);

  -- Farinha
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_farinha, 'FAR-2605', 6.000, 6.000, v_today - 15, v_today + 85, v_sup_natural, 64.00);

  -- Ômega 3
  INSERT INTO public.stock_batches (user_id, product_id, batch_code, initial_quantity, current_quantity, entry_date, expiry_date, supplier_id, acquisition_cost)
  VALUES (v_user_id, v_prod_omega, 'OMG-2609', 14.000, 14.000, v_today - 7, v_today + 320, v_sup_suple, 89.90);

  -- Movimentações históricas realistas nos últimos dias
  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_aveia, 'entry', 5.000, 5.000, 0, 5.000, now() - interval '14 days', 'Compra de reposição', 'NF 1042 - Vida Natural', 18.90, v_user_id)
  RETURNING id INTO v_mov_id;
  INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta) VALUES (v_user_id, v_mov_id, v_batch_1, 5.000);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_aveia, 'entry', 8.000, 8.000, 5.000, 13.000, now() - interval '10 days', 'Compra mensal', 'NF 1088', 18.90, v_user_id)
  RETURNING id INTO v_mov_id;
  INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta) VALUES (v_user_id, v_mov_id, v_batch_2, 8.000);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_aveia, 'exit', 0.500, -0.500, 13.000, 12.500, now() - interval '2 days', 'Oficina culinária com pacientes', 'Consumo FEFO lote AVE-2026-A', 18.90, v_user_id)
  RETURNING id INTO v_mov_id;
  INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta) VALUES (v_user_id, v_mov_id, v_batch_1, -0.500);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_whey, 'entry', 4.000, 4.000, 0, 4.000, now() - interval '12 days', 'Compra de reposição', 'Pedido NutriPro #320', 189.00, v_user_id);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_whey, 'exit', 2.000, -2.000, 10.000, 8.000, now() - interval '4 days', 'Entrega plano nutricional esportivo', 'Retirada FEFO', 189.00, v_user_id)
  RETURNING id INTO v_mov_id;
  INSERT INTO public.batch_movements (user_id, movement_id, batch_id, quantity_delta) VALUES (v_user_id, v_mov_id, v_batch_3, -2.000);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_omega, 'entry', 14.000, 14.000, 0, 14.000, now() - interval '7 days', 'Compra inicial', 'Lote OMG-2609', 89.90, v_user_id);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_pasta, 'exit', 2.000, -2.000, 2.000, 0.000, now() - interval '1 day', 'Degustação em consulta', 'Últimas unidades utilizadas', 22.90, v_user_id);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_embalagem, 'entry', 250.000, 250.000, 0, 250.000, now() - interval '5 days', 'Compra de embalagens', 'Pacotes kraft para amostras', 0.85, v_user_id);

  INSERT INTO public.stock_movements (user_id, product_id, movement_type, quantity, quantity_delta, previous_quantity, new_quantity, movement_date, reason, notes, unit_cost, created_by)
  VALUES (v_user_id, v_prod_chia, 'adjustment', 0.500, -0.500, 2.000, 1.500, now() - interval '3 days', 'Conferência de inventário', 'Ajuste após pesagem semanal', 42.50, v_user_id);

END $$;
