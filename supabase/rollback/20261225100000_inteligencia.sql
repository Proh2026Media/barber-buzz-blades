-- Suspensão operacional para incidente. Executar o arquivo inteiro em uma transação.
-- Guarda conferências, histórico e consentimentos no esquema privado. A rotina de limpeza
-- e os bloqueios antes de SMTP continuam ativos. Não reinstalar as migrações por cima.
set local lock_timeout='5s';
update inteligencia.config set diagnostico=false,encaixes=false,retorno=false,vitrine=false,
 produtos=false,versao=versao+1 where diagnostico or encaixes or retorno or vitrine or produtos;
revoke execute on function public.intel_config(uuid,jsonb,integer), public.intel_direcao(date,uuid,jsonb)
 from public,anon,authenticated;

-- Desconecta a coleta do fluxo de marcação. Retirar autorizações continua disponível.
alter table public.appointments disable trigger intel_registra_vaga;
alter table public.appointments disable trigger medir_ofertas;
alter table public.appointments disable trigger encerrar_encaixe;
alter table site_aurset.visitas disable trigger intel_entrada;
alter table site_aurset.reservas disable trigger intel_consumiu;
alter table reserva_aurset.prazos disable trigger intel_prazo;

-- Restaura a operação original com suas permissões e conserva a extensão em isolamento.
alter function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) set schema inteligencia;
revoke all on function inteligencia.site_visita(text,text,uuid,text,boolean,boolean,boolean) from public,anon,authenticated;
alter function site_aurset.site_visita(text,text,uuid,text,boolean,boolean,boolean) set schema public;
grant execute on function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) to anon,authenticated;

create or replace function public.produtos_ofertas(p_loja uuid,p_servico uuid,p_profissional text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'marca',p.marca,
   'foto',p.foto,'descricao',p.descricao,'preco',p.preco) order by p.nome,p.id),'[]')
 from public.staff s cross join lateral estoque_aurset.oferecidos(p_loja,p_servico,s.id) p
 where auth.uid() is not null and public.shop_can_see_booking(p_loja) and s.barbershop_id=p_loja and s.active
   and (s.booking_slug=p_profissional or s.id::text=p_profissional)
$$;
notify pgrst,'reload schema';
