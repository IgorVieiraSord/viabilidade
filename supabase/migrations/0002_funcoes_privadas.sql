-- Funções auxiliares de RLS saem do schema exposto pela API (alerta do Supabase Advisor).
create schema if not exists privado;
grant usage on schema privado to authenticated;

create or replace function privado.minhas_empresas() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select empresa_id from public.membros where user_id = auth.uid()
$$;
create or replace function privado.posso_editar(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where user_id = auth.uid() and empresa_id = e and papel in ('admin', 'editor'))
$$;
revoke all on function privado.minhas_empresas() from public, anon;
revoke all on function privado.posso_editar(uuid) from public, anon;
grant execute on function privado.minhas_empresas() to authenticated;
grant execute on function privado.posso_editar(uuid) to authenticated;

drop policy "ver minhas empresas" on public.empresas;
create policy "ver minhas empresas" on public.empresas for select to authenticated using (id in (select privado.minhas_empresas()));
drop policy "ver membros da empresa" on public.membros;
create policy "ver membros da empresa" on public.membros for select to authenticated using (empresa_id in (select privado.minhas_empresas()));
drop policy "ver empreendimentos" on public.empreendimentos;
create policy "ver empreendimentos" on public.empreendimentos for select to authenticated using (empresa_id in (select privado.minhas_empresas()));
drop policy "criar empreendimentos" on public.empreendimentos;
create policy "criar empreendimentos" on public.empreendimentos for insert to authenticated with check (privado.posso_editar(empresa_id));
drop policy "editar empreendimentos" on public.empreendimentos;
create policy "editar empreendimentos" on public.empreendimentos for update to authenticated using (privado.posso_editar(empresa_id)) with check (privado.posso_editar(empresa_id));
drop policy "excluir empreendimentos" on public.empreendimentos;
create policy "excluir empreendimentos" on public.empreendimentos for delete to authenticated using (privado.posso_editar(empresa_id));
drop policy "ver versoes" on public.versoes;
create policy "ver versoes" on public.versoes for select to authenticated using (empresa_id in (select privado.minhas_empresas()));
drop policy "criar versoes" on public.versoes;
create policy "criar versoes" on public.versoes for insert to authenticated
  with check (privado.posso_editar(empresa_id) and empresa_id = (select e.empresa_id from public.empreendimentos e where e.id = empreendimento_id));
drop policy "editar rascunho" on public.versoes;
create policy "editar rascunho" on public.versoes for update to authenticated
  using (privado.posso_editar(empresa_id) and status = 'rascunho') with check (privado.posso_editar(empresa_id));

-- aprovar_versao continua pública para usuários logados (intencional: checa permissão por dentro)
create or replace function public.aprovar_versao(v uuid, obs text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.versoes; novo uuid;
begin
  select * into r from public.versoes where id = v for update;
  if r.id is null or r.status <> 'rascunho' then raise exception 'Rascunho não encontrado'; end if;
  if not privado.posso_editar(r.empresa_id) then raise exception 'Sem permissão'; end if;
  update public.versoes set status = 'aprovada', aprovada_em = now(), aprovada_por = auth.uid(), observacao = coalesce(obs, observacao) where id = v;
  insert into public.versoes(empreendimento_id, empresa_id, numero, entradas, resumo)
    values (r.empreendimento_id, r.empresa_id, r.numero + 1, r.entradas, r.resumo) returning id into novo;
  return novo;
end $$;
revoke all on function public.aprovar_versao(uuid, text) from public, anon;
grant execute on function public.aprovar_versao(uuid, text) to authenticated;

drop function public.minhas_empresas();
drop function public.posso_editar(uuid);
