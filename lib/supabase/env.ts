export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return {
    url: url ?? '',
    anonKey: anonKey ?? '',
    isConfigured: Boolean(url && anonKey),
  };
}

export function assertSupabaseEnv() {
  const { url, anonKey, isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    throw new Error(
      'Variáveis de ambiente do Supabase não configuradas (NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY). Consulte o arquivo .env.example.'
    );
  }
  return { url, anonKey };
}
