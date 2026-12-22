-- Executar somente em banco descartável, dentro de BEGIN/ROLLBACK.
-- A recuperação automática exige certeza de que o transporte não foi iniciado.
do $$
declare
  loja uuid:=gen_random_uuid();
  a uuid;
  b uuid;
  c uuid;
  tentativa public.email_outbox%rowtype;
begin
  insert into public.barbershops(id,name,slug) values(loja,'Fila de teste','fila-'||left(loja::text,8));
  a:=public.enqueue_email_message(loja,'a@example.invalid','booking.confirmed','Teste','Corpo','a-'||loja);
  if public.enqueue_email_message(loja,'a@example.invalid','booking.confirmed','Teste','Corpo','a-'||loja) is not null then raise exception 'Duplicou o aviso'; end if;
  select * into strict tentativa from public.claim_email_dispatch(1);
  if tentativa.id<>a or tentativa.attempts<>1 or tentativa.smtp_started is distinct from false
    or exists(select from public.claim_email_dispatch(1)) then raise exception 'Reserva duplicada'; end if;
  if public.start_email_smtp(a,2) or not public.start_email_smtp(a,1) or public.start_email_smtp(a,1)
    then raise exception 'Início SMTP inválido';end if;
  if not public.finish_email_dispatch(a,1,'aceito') or not public.finish_email_dispatch(a,1,'aceito')
    then raise exception 'Confirmação não idempotente';end if;
  b:=public.enqueue_email_message(loja,'b@example.invalid','booking.confirmed','Teste','Corpo','b-'||loja);
  perform public.claim_email_dispatch(1);
  perform public.start_email_smtp(b,1);
  c:=public.enqueue_email_message(loja,'c@example.invalid','booking.confirmed','Teste','Corpo','c-'||loja);
  perform public.claim_email_dispatch(1);
  update public.email_outbox set claimed_at=now()-interval '11 minutes' where id in (b,c);
  select * into strict tentativa from public.claim_email_dispatch(1);
  if tentativa.id<>c or tentativa.attempts<>2 then raise exception 'Recuperação incorreta'; end if;
  if not exists(select from email_outbox where id=b and status='failed' and attempts=1 and error like 'Entrega incerta%')
    then raise exception 'Um envio incerto voltou à fila';end if;
  if not exists(select from email_outbox where id=a and status='sent' and attempts=1)
    then raise exception 'Envio já confirmado foi repetido';end if;
  if not public.finish_email_dispatch(c,2,'antes_smtp') or exists(select from public.claim_email_dispatch(1))
    then raise exception 'Nova tentativa sem intervalo';end if;
end $$;
