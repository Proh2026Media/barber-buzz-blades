export const encaixesPt = {
  "intel.encaixes.titulo": "Pedidos de encaixe",
  "intel.encaixes.pedir": "Quero saber se abrir outro horário",
  "intel.encaixes.entrada": "Aviso de encaixe",
  "intel.encaixes.resumo": "Pedidos dos últimos 30 dias",
  "intel.encaixes.pedidos": "Pedidos",
  "intel.encaixes.pendentes": "Na espera",
  "intel.encaixes.enfileirados": "Na fila de envio",
  "intel.encaixes.enviados": "E-mails enviados",
  "intel.encaixes.falhas": "Envios interrompidos",
  "intel.encaixes.agendados": "Horários confirmados",
  "intel.encaixes.presentes": "Presenças registradas",
  "intel.encaixes.retirados": "Pedidos retirados",
  "intel.encaixes.atualizar": "Atualizar fila",
  "intel.encaixes.regra":
    "A primeira pessoa com um pedido compatível tem prioridade. Confira cada aviso antes de enviar. O horário continua disponível para outros clientes.",
  "intel.encaixes.conferencia":
    "Somente reservas do mesmo serviço, profissional e horário confirmadas após o envio entram no resultado. O envio não comprova a leitura.",
  "intel.encaixes.vazia": "Nenhuma oferta pronta para revisão agora.",
  "intel.encaixes.aprovar": "Revisar aviso",
  "intel.encaixes.voltar": "Voltar",
  "intel.encaixes.enviar": "Enviar um e-mail",
  "intel.encaixes.aviso": "Aviso na fila de envio. A vaga será conferida novamente.",
  "intel.encaixes.erro": "Não foi possível atualizar a fila. Tente novamente.",
  "intel.encaixes.mudou":
    "Não foi possível enviar. Atualize a fila e confira a disponibilidade e o prazo.",
  "intel.encaixes.preferencia":
    "Para pedir o aviso, confirme seu e-mail e habilite “Receber ofertas” em Privacidade.",
  "intel.encaixes.escolha":
    "Escolha quando pode começar o atendimento. O pedido vale por até sete dias e não garante reserva.",
  "intel.encaixes.primeiro": "Primeiro dia",
  "intel.encaixes.ultimo": "Último dia",
  "intel.encaixes.de": "A partir de",
  "intel.encaixes.ate": "Antes de",
  "intel.encaixes.antecedencia": "Antecedência mínima",
  "intel.encaixes.min": "{n} min",
  "intel.encaixes.horas": "{n} h",
  "intel.encaixes.permissao":
    "Autorizo esta loja a enviar um e-mail para este pedido. Posso retirar a autorização na agenda.",
  "intel.encaixes.solicitar": "Pedir aviso",
  "intel.encaixes.feito": "Pedido registrado. O horário ainda precisa ser confirmado.",
  "intel.encaixes.erroPedido":
    "Não foi possível salvar. Confira a faixa, a autorização e se já tem uma reserva desse serviço.",
  "intel.encaixes.erroRetirar":
    "Não foi possível retirar o pedido. Atualize e confira se ainda está ativo.",
  "intel.encaixes.invalido": "Confira as datas e o intervalo de horas solicitado.",
  "intel.encaixes.cancelar": "Retirar pedido",
  "intel.encaixes.cancelado": "Pedido retirado. E-mails já enviados podem chegar.",
  "intel.encaixes.oferta":
    "Vaga encontrada em {horario}. Consulte a agenda para confirmar se ainda está livre.",
  "intel.encaixes.ativo": "Aviso solicitado",
  "intel.encaixes.espera": "Aguarde…",
} as const;

type Encaixes = Record<keyof typeof encaixesPt, string>;
export const encaixesPtPT = {
  ...encaixesPt,
  "intel.encaixes.titulo": "Pedidos de vaga",
  "intel.encaixes.pedir": "Avisar-me se ficar livre outra hora",
  "intel.encaixes.entrada": "Aviso de vaga",
  "intel.encaixes.pendentes": "Em espera",
  "intel.encaixes.presentes": "Presenças registadas",
  "intel.encaixes.atualizar": "Atualizar lista",
  "intel.encaixes.regra":
    "O primeiro pedido compatível tem prioridade. Reveja cada aviso antes do envio. Outros clientes podem continuar a reservar este horário.",
  "intel.encaixes.aprovar": "Rever aviso",
  "intel.encaixes.aviso": "Aviso em fila de envio. A disponibilidade será verificada novamente.",
  "intel.encaixes.preferencia":
    "Para pedir o aviso, confirme o seu e-mail e ative «Receber ofertas» em Privacidade.",
  "intel.encaixes.feito": "Pedido registado. Ainda é necessário confirmar a reserva.",
  "intel.encaixes.erroPedido":
    "Não foi possível guardar o pedido. Verifique o intervalo, a autorização e se já tem uma reserva deste serviço.",
} as const satisfies Encaixes;
export const encaixesEn = {
  "intel.encaixes.titulo": "Waitlist requests",
  "intel.encaixes.pedir": "Let me know if another time opens up",
  "intel.encaixes.entrada": "Waitlist alert",
  "intel.encaixes.resumo": "Requests in the last 30 days",
  "intel.encaixes.pedidos": "Requests",
  "intel.encaixes.pendentes": "Waiting",
  "intel.encaixes.enfileirados": "Queued for delivery",
  "intel.encaixes.enviados": "Emails sent",
  "intel.encaixes.falhas": "Interrupted deliveries",
  "intel.encaixes.agendados": "Confirmed bookings",
  "intel.encaixes.presentes": "Attendance recorded",
  "intel.encaixes.retirados": "Withdrawn requests",
  "intel.encaixes.atualizar": "Refresh queue",
  "intel.encaixes.regra":
    "The earliest matching request comes first. Review each alert before sending it. Other clients can still book this time.",
  "intel.encaixes.conferencia":
    "Only bookings for this service, professional and time confirmed after the email was sent count here. Sending does not prove the email was read.",
  "intel.encaixes.vazia": "There are no offers ready to review.",
  "intel.encaixes.aprovar": "Review alert",
  "intel.encaixes.voltar": "Back",
  "intel.encaixes.enviar": "Send one email",
  "intel.encaixes.aviso": "Alert queued. Availability will be checked again.",
  "intel.encaixes.erro": "We couldn’t refresh the queue. Try again.",
  "intel.encaixes.mudou":
    "We couldn’t send this alert. Refresh the queue and check availability and the deadline.",
  "intel.encaixes.preferencia":
    "Verify your email and enable “Receive offers” under Privacy to request alerts.",
  "intel.encaixes.escolha":
    "Select when you can start your appointment. Requests last up to seven days and do not guarantee a booking.",
  "intel.encaixes.primeiro": "First day",
  "intel.encaixes.ultimo": "Last day",
  "intel.encaixes.de": "From",
  "intel.encaixes.ate": "Before",
  "intel.encaixes.antecedencia": "Minimum notice",
  "intel.encaixes.min": "{n} min",
  "intel.encaixes.horas": "{n} h",
  "intel.encaixes.permissao":
    "I allow this shop to send one email about this request. I can withdraw permission on the booking page.",
  "intel.encaixes.solicitar": "Request an alert",
  "intel.encaixes.feito": "Request received. You still need to confirm your booking.",
  "intel.encaixes.erroPedido":
    "We couldn’t save this request. Check your time range and permission, and make sure you haven’t already booked this service.",
  "intel.encaixes.erroRetirar":
    "We couldn’t withdraw your request. Refresh to see if it’s still active.",
  "intel.encaixes.invalido": "Check your dates and time range.",
  "intel.encaixes.cancelar": "Withdraw request",
  "intel.encaixes.cancelado": "Request withdrawn. An email sent earlier may still arrive.",
  "intel.encaixes.oferta":
    "A time opened up at {horario}. Check the booking page to make sure it’s still available.",
  "intel.encaixes.ativo": "Alert requested",
  "intel.encaixes.espera": "Please wait…",
} as const satisfies Encaixes;
export const encaixesEs = {
  "intel.encaixes.titulo": "Solicitudes en espera",
  "intel.encaixes.pedir": "Avisarme si se libera otro horario",
  "intel.encaixes.entrada": "Aviso de disponibilidad",
  "intel.encaixes.resumo": "Solicitudes de los últimos 30 días",
  "intel.encaixes.pedidos": "Solicitudes",
  "intel.encaixes.pendentes": "En espera",
  "intel.encaixes.enfileirados": "En cola de envío",
  "intel.encaixes.enviados": "Correos enviados",
  "intel.encaixes.falhas": "Envíos interrumpidos",
  "intel.encaixes.agendados": "Reservas confirmadas",
  "intel.encaixes.presentes": "Asistencias registradas",
  "intel.encaixes.retirados": "Solicitudes retiradas",
  "intel.encaixes.atualizar": "Actualizar lista",
  "intel.encaixes.regra":
    "La primera solicitud compatible tiene prioridad. Revisa cada aviso antes de enviarlo. Otros clientes aún pueden reservar este horario.",
  "intel.encaixes.conferencia":
    "Solo cuentan las reservas del mismo servicio, profesional y horario confirmadas después del envío. El envío no demuestra que el correo se haya leído.",
  "intel.encaixes.vazia": "No hay ofertas para revisar ahora.",
  "intel.encaixes.aprovar": "Revisar aviso",
  "intel.encaixes.voltar": "Volver",
  "intel.encaixes.enviar": "Enviar un correo",
  "intel.encaixes.aviso": "Aviso en cola. Se volverá a comprobar la disponibilidad.",
  "intel.encaixes.erro": "No pudimos actualizar la lista. Inténtalo de nuevo.",
  "intel.encaixes.mudou":
    "No pudimos enviar el aviso. Actualiza la lista y comprueba la disponibilidad y el plazo.",
  "intel.encaixes.preferencia":
    "Confirma tu correo y activa «Recibir ofertas» en Privacidad para solicitar el aviso.",
  "intel.encaixes.escolha":
    "Indica cuándo puedes empezar. La solicitud dura hasta siete días y no garantiza la reserva.",
  "intel.encaixes.primeiro": "Primer día",
  "intel.encaixes.ultimo": "Último día",
  "intel.encaixes.de": "A partir de",
  "intel.encaixes.ate": "Antes de",
  "intel.encaixes.antecedencia": "Antelación mínima",
  "intel.encaixes.min": "{n} min",
  "intel.encaixes.horas": "{n} h",
  "intel.encaixes.permissao":
    "Autorizo a este establecimiento a enviarme un correo sobre esta solicitud. Puedo retirar el permiso desde la agenda.",
  "intel.encaixes.solicitar": "Solicitar aviso",
  "intel.encaixes.feito": "Solicitud registrada. Aún debes confirmar la reserva.",
  "intel.encaixes.erroPedido":
    "No pudimos guardar la solicitud. Revisa el horario, el permiso y si ya tienes una reserva de este servicio.",
  "intel.encaixes.erroRetirar":
    "No pudimos retirar la solicitud. Actualiza la agenda para comprobar si sigue activa.",
  "intel.encaixes.invalido": "Comprueba las fechas y el horario.",
  "intel.encaixes.cancelar": "Retirar solicitud",
  "intel.encaixes.cancelado": "Solicitud retirada. Aún puedes recibir correos que ya se enviaron.",
  "intel.encaixes.oferta":
    "Se ha liberado un horario para {horario}. Consulta la agenda para comprobar que aún esté disponible.",
  "intel.encaixes.ativo": "Aviso solicitado",
  "intel.encaixes.espera": "Espera…",
} as const satisfies Encaixes;
