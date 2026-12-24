-- A conciliação não deixa uma autorização permanente no validador.
do $restaurar$
declare anterior text;
begin
 select definicao into strict anterior from pg_temp.ext_validador_original;
 execute anterior;
 if pg_get_functiondef('reserva_aurset.validar()'::regprocedure) is distinct from anterior then
   raise exception 'Validador de agenda divergente';
 end if;
end $restaurar$;
drop function manutencao.externa_mesmo_evento(public.appointments,timestamptz);
drop table pg_temp.ext_validador_original;
