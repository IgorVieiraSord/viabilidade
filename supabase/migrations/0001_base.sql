-- Base multiempresa: empresas, membros, empreendimentos e versões de viabilidade.

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table public.membros (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'admin' check (papel in ('admin', 'editor', 'leitor')),
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);
create index membros_user_idx on public.membros(user_id);

create table public.empreendimentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null,
  codigo text,
  endereco text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index empreendimentos_empresa_idx on public.empreendimentos(empresa_id);

-- Cada empreendimento tem um rascunho editável e versões aprovadas (congeladas, imutáveis).
create table public.versoes (
  id uuid primary key default gen_random_uuid(),
  empreendimento_id uuid not null references public.empreendimentos(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  numero int not null,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovada')),
  observacao text,
  entradas jsonb not null,
  resumo jsonb,
  aprovada_em timestamptz,
  aprovada_por uuid references auth.users(id),
  criado_por uuid references auth.users(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  unique (empreendimento_id, numero)
);
create index versoes_emp_idx on public.versoes(empreendimento_id);
create index versoes_empresa_idx on public.versoes(empresa_id);
create unique index versoes_um_rascunho on public.versoes(empreendimento_id) where status = 'rascunho';

-- Funções auxiliares de acesso (security definer para evitar recursão de RLS)
create or replace function public.minhas_empresas() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select empresa_id from public.membros where user_id = auth.uid()
$$;

create or replace function public.posso_editar(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where user_id = auth.uid() and empresa_id = e and papel in ('admin', 'editor'))
$$;

-- Ao cadastrar um usuário, cria a empresa dele
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare eid uuid;
begin
  insert into public.empresas(nome) values (coalesce(new.raw_user_meta_data->>'empresa', 'Minha empresa')) returning id into eid;
  insert into public.membros(empresa_id, user_id, papel) values (eid, new.id, 'admin');
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.novo_usuario();

-- Versão aprovada não pode mudar
create or replace function public.protege_versao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'aprovada' then raise exception 'Versão aprovada não pode ser alterada'; end if;
  new.atualizado_em := now();
  return new;
end $$;
create trigger protege_versao before update on public.versoes for each row execute function public.protege_versao();

alter table public.empresas enable row level security;
alter table public.membros enable row level security;
alter table public.empreendimentos enable row level security;
alter table public.versoes enable row level security;

create policy "ver minhas empresas" on public.empresas for select to authenticated
  using (id in (select public.minhas_empresas()));
create policy "admin renomeia empresa" on public.empresas for update to authenticated
  using (exists (select 1 from public.membros m where m.empresa_id = id and m.user_id = (select auth.uid()) and m.papel = 'admin'));

create policy "ver membros da empresa" on public.membros for select to authenticated
  using (empresa_id in (select public.minhas_empresas()));

create policy "ver empreendimentos" on public.empreendimentos for select to authenticated
  using (empresa_id in (select public.minhas_empresas()));
create policy "criar empreendimentos" on public.empreendimentos for insert to authenticated
  with check (public.posso_editar(empresa_id));
create policy "editar empreendimentos" on public.empreendimentos for update to authenticated
  using (public.posso_editar(empresa_id)) with check (public.posso_editar(empresa_id));
create policy "excluir empreendimentos" on public.empreendimentos for delete to authenticated
  using (public.posso_editar(empresa_id));

create policy "ver versoes" on public.versoes for select to authenticated
  using (empresa_id in (select public.minhas_empresas()));
create policy "criar versoes" on public.versoes for insert to authenticated
  with check (public.posso_editar(empresa_id)
    and empresa_id = (select e.empresa_id from public.empreendimentos e where e.id = empreendimento_id));
create policy "editar rascunho" on public.versoes for update to authenticated
  using (public.posso_editar(empresa_id) and status = 'rascunho') with check (public.posso_editar(empresa_id));

-- Aprova o rascunho: congela-o e abre um novo rascunho a partir dele
create or replace function public.aprovar_versao(v uuid, obs text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.versoes; novo uuid;
begin
  select * into r from public.versoes where id = v for update;
  if r.id is null or r.status <> 'rascunho' then raise exception 'Rascunho não encontrado'; end if;
  if not public.posso_editar(r.empresa_id) then raise exception 'Sem permissão'; end if;
  update public.versoes set status = 'aprovada', aprovada_em = now(), aprovada_por = auth.uid(), observacao = coalesce(obs, observacao) where id = v;
  insert into public.versoes(empreendimento_id, empresa_id, numero, entradas, resumo)
    values (r.empreendimento_id, r.empresa_id, r.numero + 1, r.entradas, r.resumo) returning id into novo;
  return novo;
end $$;
revoke all on function public.aprovar_versao(uuid, text) from public, anon;
grant execute on function public.aprovar_versao(uuid, text) to authenticated;
revoke all on function public.novo_usuario() from public, anon, authenticated;
