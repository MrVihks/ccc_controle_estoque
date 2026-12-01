import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

describe('Proteção de rotas no proxy.ts', () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  it('redireciona rotas privadas para /login quando Supabase não está configurado', async () => {
    const { proxy } = await import('@/proxy');
    const req = new NextRequest('http://localhost:3000/produtos');
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/login?error=env_not_configured');
  });

  it('permite acesso à rota pública /login sem redirecionamento em loop', async () => {
    const { proxy } = await import('@/proxy');
    const req = new NextRequest('http://localhost:3000/login');
    const res = await proxy(req);

    expect(res.status).toBe(200);
  });
});
