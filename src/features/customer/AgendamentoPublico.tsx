import { PedidoEncaixe } from "@/features/inteligencia/Encaixes";
import { useOfertas } from "@/features/produtos/useOfertas";
import { Ofertas } from "@/features/produtos/Ofertas";
import { useAvailabilitySignal } from "@/lib/shop/availability-signal";
import { garantirPrazo, motivoPrazo } from "./booking/reserva-temporaria";
import { medir, registrarBusca, visitaParaBusca } from "../site/visita";
import { faixaDeHora } from "../site/aquisicao";
import type { EscolhaDaAgenda } from "../site/modelo";
import { Medicao } from "../site/medicao";
import { DatasAgenda, FichaAgenda, ServicosAgenda } from "./booking/AgendaVisual";
import { orientar } from "./booking/foco";
import { PainelEquipe } from "@/features/marketing/EquipeVitrine";
import { ProximaVagaVitrine } from "@/features/marketing/ProximoHorario";
import type { LandingData } from "@/features/marketing/shop-landing";
import { useCatalogoAgendaPublica, type Catalogo } from "./booking/catalogo-publico";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { useRegrasAgenda, useVezAgenda } from "./booking/sugestoes";
import type { TicketData } from "./booking/ticket";
import { AtivarChave } from "../auth/AcessoRapido";
import { useAtualizacao } from "@/features/refresh/registro";
import { useConfirmarNaVitrine, type FalhaPublica } from "./booking/useConfirmarNaVitrine";
import { useEffect, useLayoutEffect, useMemo, useState, useRef, type CSSProperties } from "react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  CalendarCheck,
  LogIn,
  RotateCcw,
  Sunrise,
  Sun,
  Moon,
  ArrowRight,
} from "lucide-react";
import { sanitizeNext } from "@/lib/auth/destination";
import { useAuthSession } from "@/lib/auth/use-auth-session";
import { Abertura } from "@/components/Abertura";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EmptyState, LoadingState, Notice } from "@/components/visual";
import { retomarAgendaPublica, type RetornoAgendaPublica } from "./booking/retorno-publico";
import { WorkspaceFrame, WorkspaceHeading } from "@/components/visual/WorkspaceHeader";
import { SeloBarbearia } from "@/components/SeloBarbearia";
import { BrandRootVariables } from "@/features/shop/BrandRootVariables";
import { FontesDaPagina } from "@/features/shop/FontesDaPagina";
import { supabase } from "@/integrations/supabase/client";
import { useDevice } from "@/lib/device";
import { useI18n } from "@/lib/i18n";
import {
  formatShopDate,
  shiftDateKey,
  shopDateTime,
  weekdayForDateKey,
} from "@/lib/shop/appointments";
import { brandCornerClass, brandFontScopeClass, brandVariables } from "@/lib/shop/branding";
import {
  BookingDone,
  BookingDateChoices,
  BookingProfessionalCard,
  BookingReview,
  ServiceChoices,
  StaffChoices,
  StepCard,
  TimeGrid,
  useBookingSteps,
} from "./booking/BookingParts";

type Contexto = {
  vitrine?: LandingData;
  aoEscolherNaAgenda?: (escolha: EscolhaDaAgenda | null) => void;
  equipeNoSite?: boolean;
  atual?: boolean;
  turno?: string;
  loja: string;
  service?: string;
  barber?: string;
  equipe?: boolean;
  day?: string;
  time?: string;
};
function buscaAgenda({ loja, equipe, barber, ...escolhas }: Contexto) {
  return {
    tab: "agendar",
    shop: loja,
    join: undefined,
    reserva: undefined,
    barber,
    equipe: equipe ? (true as const) : undefined,
    ...escolhas,
  };
}

function acessoAoAgendamento(contexto: Contexto) {
  const parametros = new URLSearchParams({ tab: "agendar", shop: contexto.loja });
  for (const chave of ["barber", "service", "day", "time", "turno"] as const) {
    if (contexto[chave]) parametros.set(chave, contexto[chave]);
  }
  if (contexto.equipe) parametros.set("equipe", "1");
  return { shop: contexto.loja, next: sanitizeNext("/app?" + parametros) ?? "/app?tab=agendar" };
}

export function AgendamentoNaPagina({
  host,
  lojaId,
  revisaoEscolha,
  voltarAVitrine,
  vitrine,
  aoEscolherNaAgenda,
  equipeNoSite,
  atual,
  ...contexto
}: Contexto & {
  host: string;
  lojaId: string;
  voltarAVitrine?: () => void;
  revisaoEscolha?: number;
}) {
  const { t } = useI18n();
  const conta = useAuthSession();
  const { session } = conta;
  const catalogo = useCatalogoAgendaPublica(host, contexto.loja);
  const marcaIncompativel = catalogo.data && catalogo.data.marca.id !== lojaId;
  return (
    <section
      className={vitrine ? "agenda-publica" : "agenda-na-pagina booking-flow space-y-4"}
      aria-labelledby="agenda-na-pagina-titulo"
    >
      <div
        className={
          vitrine
            ? "sr-only"
            : "workspace-section-title flex flex-wrap items-center justify-between gap-2"
        }
      >
        <div className="app-section-title min-w-0">
          <WorkspaceHeading>
            <Calendar aria-hidden />
            <h2
              id="agenda-na-pagina-titulo"
              tabIndex={-1}
              className="scroll-mt-6 [overflow-wrap:anywhere]"
            >
              {t("booking.title")}
            </h2>
          </WorkspaceHeading>
        </div>
        {voltarAVitrine && (
          <button type="button" className="action-button action-edit" onClick={voltarAVitrine}>
            <ArrowLeft className="size-4" aria-hidden />
            {t("shopLanding.backToShowcase")}
          </button>
        )}
      </div>
      {catalogo.isError || marcaIncompativel ? (
        <Notice
          tone="danger"
          title={t("shopLanding.errorText")}
          action={{
            label: t("visual.retry"),
            icon: RotateCcw,
            onClick: () => void catalogo.refetch(),
          }}
        />
      ) : catalogo.data === null ? (
        <div className="booking-section">
          {session ? (
            <Link
              className="action-button action-confirm w-fit"
              to="/app"
              search={buscaAgenda(contexto)}
            >
              <Calendar className="size-4" aria-hidden />
              {t("booking.title")}
            </Link>
          ) : (
            <>
              <p>{t("booking.signInToSeeTimes")}</p>
              <Link
                className="action-button action-confirm w-fit"
                to="/auth"
                search={acessoAoAgendamento(contexto)}
              >
                <LogIn className="size-4" aria-hidden />
                {t("auth.submit.signin")}
              </Link>
            </>
          )}
        </div>
      ) : catalogo.data ? (
        <AgendaDaLoja
          {...contexto}
          vitrine={vitrine}
          aoEscolherNaAgenda={aoEscolherNaAgenda}
          equipeNoSite={equipeNoSite}
          atual={atual}
          host={host}
          catalogo={catalogo.data}
          naPagina
          revisaoEscolha={revisaoEscolha}
          conta={conta}
        />
      ) : (
        <LoadingState variant="cards" count={2} label={t("booking.loadingCatalog")} />
      )}
    </section>
  );
}

export function AgendamentoPublico(contexto: Contexto) {
  const conta = useAuthSession();
  const { t } = useI18n();
  const host = window.location.hostname;
  const catalogo = useCatalogoAgendaPublica(host, contexto.loja);
  if (catalogo.isError)
    return <Abertura erro={t("shopLanding.errorTitle")} tentar={() => void catalogo.refetch()} />;
  if (catalogo.data === null)
    return <Navigate to="/auth" replace search={acessoAoAgendamento(contexto)} />;
  if (!catalogo.data) return <Abertura />;
  return <AgendaDaLoja {...contexto} host={host} catalogo={catalogo.data} conta={conta} />;
}

function primeiroDiaAberto(inicio: string, fim: string, fechados: number[]) {
  for (let d = inicio; d <= fim; d = shiftDateKey(d, 1)) {
    if (!fechados.includes(weekdayForDateKey(d))) return d;
  }
  return inicio;
}
function AgendaDaLoja({
  loja,
  host,
  service,
  turno,
  barber,
  equipe: escolhaEditavel,
  day,
  time,
  catalogo,
  vitrine,
  aoEscolherNaAgenda,
  equipeNoSite,
  atual = true,
  naPagina = false,
  conta,
  revisaoEscolha,
}: Contexto & {
  host: string;
  catalogo: Catalogo;
  naPagina?: boolean;
  conta: ReturnType<typeof useAuthSession>;
  revisaoEscolha?: number;
}) {
  const { t, intlLocale } = useI18n();
  const navigate = useNavigate();

  const expandida = useDevice() !== "celular";
  const { marca, fuso } = catalogo;
  const direto = turno || escolhaEditavel ? undefined : barber;
  const opcoes = useMemo(
    () => (direto ? catalogo.opcoes.filter((o) => o.profissional === direto) : catalogo.opcoes),
    [catalogo.opcoes, direto],
  );
  const endereco = window.location.pathname + window.location.search;
  const [retorno] = useState(() => {
    if (naPagina && escolhaEditavel && (barber || service)) return undefined;
    return retomarAgendaPublica(window.history.state?.agendaPublica, marca.id, endereco, {
      inicio: catalogo.inicio,
      fim: catalogo.fim,
      opcoes,
    });
  });
  const [escolhido, escolherProfissional] = useState<RetornoAgendaPublica["profissional"]>(() => {
    if (retorno) return retorno.profissional;
    return barber && opcoes.some((o) => o.profissional === barber) ? { slug: barber, turno } : null;
  });
  // Na vitrine, a seleção do cartão passa a limitar também os serviços do painel.
  const porServico = Boolean(
    naPagina &&
    escolhaEditavel &&
    !(vitrine && escolhido) &&
    (service || (!barber && retorno?.porServico)),
  );
  const [idServico, escolherServico] = useState(() => {
    if (retorno) return retorno.servico;
    const compativeis = opcoes.filter((o) => !barber || o.profissional === barber);
    return compativeis.find((o) => o.servico === service)?.servico;
  });
  const diaInicial =
    retorno?.dia ?? (day && day >= catalogo.inicio && day <= catalogo.fim ? day : catalogo.inicio);
  const primeiroDia =
    vitrine && catalogo.fechados?.length
      ? primeiroDiaAberto(catalogo.inicio, catalogo.fim, catalogo.fechados)
      : catalogo.inicio;
  const [dia, definirDia] = useState(
    diaInicial === catalogo.inicio && !retorno && !day ? primeiroDia : diaInicial,
  );
  const [hora, definirHora] = useState(
    retorno ? retorno.hora : diaInicial === day ? time : undefined,
  );
  const [revisaoAplicada, setRevisaoAplicada] = useState(revisaoEscolha);
  const novaEscolha = revisaoAplicada !== revisaoEscolha;
  const regras = useRegrasAgenda(marca.id, escolhido?.slug);
  const permite = regras.data?.manual === false;
  const vez = useVezAgenda(marca.id, idServico, dia, permite && !direto && !escolhido);
  const indicacao = permite && !escolhido && !direto ? vez.data : null;
  const profissional =
    escolhido && (!escolhido.turno || permite) ? escolhido.slug : indicacao?.slug;
  const turnoAtual = permite ? (escolhido?.turno ?? indicacao?.turno) : undefined;
  const opcoesEquipe =
    (porServico || (vitrine && !escolhido)) && idServico
      ? opcoes.filter((opcao) => opcao.servico === idServico)
      : opcoes;
  const equipe = Array.from(new Map(opcoesEquipe.map((o) => [o.profissional, o])).values());
  const membros = equipe.map((o, index) => ({
    index,
    member: { id: o.profissional, display_name: o.pessoa, avatar_url: o.foto, bio: o.bio },
  }));
  const ofertasDoProfissional = new Map(
    opcoes
      .filter((opcao) => opcao.profissional === profissional)
      .map((opcao) => [opcao.servico, opcao]),
  );
  const opcoesServico =
    profissional && !porServico && (!vitrine || escolhido)
      ? [...ofertasDoProfissional.values()]
      : opcoes;
  const servicos = Array.from(new Map(opcoesServico.map((o) => [o.servico, o])).values(), (o) => ({
    id: o.servico,
    name: o.nome,
    description: o.descricao,
    icon: ofertasDoProfissional.get(o.servico)?.icone_profissional ?? o.icone,
  }));
  const servico = servicos.find((s) => s.id === (idServico ?? regras.data?.servico));
  const escolha = servico ? ofertasDoProfissional.get(servico.id) : undefined;
  const indiceMembro = equipe.findIndex((opcao) => opcao.profissional === profissional);
  const equipeDefinida = Boolean(escolhido && indiceMembro >= 0);
  // Uma sugestão do rodízio ainda não é a escolha do cliente.
  const contatoEscolhido = equipeDefinida ? (profissional ?? null) : null;
  // Reflete a seleção antes da pintura, sem remontar o painel ou duplicar o catálogo.
  useLayoutEffect(() => {
    aoEscolherNaAgenda?.({
      loja: marca.id,
      profissional: contatoEscolhido,
      servico: idServico,
      opcoes,
    });
    return () => aoEscolherNaAgenda?.(null);
  }, [aoEscolherNaAgenda, marca.id, contatoEscolhido, idServico, opcoes]);
  const servicoDefinido = Boolean(servico && idServico && (porServico || escolha));
  const sugerirServico = Boolean(!idServico && servico && regras.data?.servico === servico.id);
  const datas = useMemo(() => {
    const dias: string[] = [];
    for (let d = catalogo.inicio; d <= catalogo.fim; d = shiftDateKey(d, 1)) dias.push(d);
    return dias;
  }, [catalogo.inicio, catalogo.fim]);
  const fechados = useMemo(
    () => catalogo.fechados && new Set(catalogo.fechados),
    [catalogo.fechados],
  );
  const consultarHorarios = equipeDefinida && servicoDefinido && Boolean(escolha);
  const grade = useQuery({
    queryKey: ["horarios-publicos", host, servico?.id, profissional, dia],
    refetchInterval: atual ? 15_000 : false,
    refetchIntervalInBackground: false,
    enabled: consultarHorarios,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("consultar_agenda_publica", {
          p_host: host,
          p_servico: servico!.id,
          p_profissional: profissional!,
          p_dia: dia,
        })
        .abortSignal(signal);
      if (error || !Array.isArray(data)) throw error ?? new Error("Horários indisponíveis");
      return data.filter((v): v is string => typeof v === "string");
    },
  });
  useAvailabilitySignal(consultarHorarios ? marca.id : null, () => void grade.refetch());
  const horarios = useMemo(
    () => (grade.data ?? []).map((h) => shopDateTime(dia, h, fuso)),
    [grade.data, dia, fuso],
  );
  const conferindoHorario = Boolean(hora && !grade.isFetchedAfterMount);
  const gradeConferida = equipeDefinida && servicoDefinido && grade.isSuccess && !conferindoHorario;
  const posicao = gradeConferida ? grade.data.indexOf(hora ?? "") : -1;
  const horario = horarios[posicao];
  useEffect(() => {
    if (!equipeDefinida || !servicoDefinido) return;
    if (grade.isError) medir(marca.id, "erro");
    else if (gradeConferida && hora && !horario) medir(marca.id, "perdido");
    else if (gradeConferida && !horarios.length) medir(marca.id, "sem_vagas");
  }, [
    marca.id,
    equipeDefinida,
    servicoDefinido,
    grade.isError,
    gradeConferida,
    hora,
    horario,
    horarios.length,
  ]);
  // Somente uma data tocada pelo visitante conta como procura. A consulta periódica,
  // uma data sugerida ou a escolha em outra loja não geram procura por conta própria.
  const [pedidoDia, pedirDia] = useState<{
    dia: string;
    visita: string;
    servico?: string;
    slug?: string;
  } | null>(null);
  function procurarDia(d: string) {
    const visita = visitaParaBusca(marca.id);
    pedirDia(
      visita ? { dia: d, visita, servico: idServico, slug: contatoEscolhido ?? undefined } : null,
    );
    medir(marca.id, "dia");
  }
  const enviado = useRef<typeof pedidoDia>(null);
  useEffect(() => {
    if (
      !pedidoDia ||
      enviado.current === pedidoDia ||
      !consultarHorarios ||
      !profissional ||
      !idServico ||
      grade.isFetching ||
      grade.isPaused ||
      grade.isPending
    )
      return;
    enviado.current = pedidoDia;
    if (
      pedidoDia.dia !== dia ||
      (pedidoDia.slug && pedidoDia.slug !== profissional) ||
      (pedidoDia.servico && pedidoDia.servico !== idServico)
    )
      return;
    registrarBusca({
      p_visita: pedidoDia.visita,
      p_loja: marca.id,
      p_slug: profissional,
      p_servico: idServico,
      p_dia: dia,
      p_faixa: "dia",
      p_resultado: grade.isError ? "erro" : horarios.length ? "livre" : "vazia",
    });
  }, [
    pedidoDia,
    consultarHorarios,
    profissional,
    idServico,
    grade.isFetching,
    grade.isPaused,
    grade.isPending,
    grade.isError,
    dia,
    marca.id,
    horarios.length,
  ]);
  function observarHora(h: string | undefined) {
    medir(marca.id, "hora");
    const visita = visitaParaBusca(marca.id);
    if (visita && h && consultarHorarios && profissional && idServico)
      registrarBusca({
        p_visita: visita,
        p_loja: marca.id,
        p_slug: profissional,
        p_servico: idServico,
        p_dia: dia,
        p_faixa: faixaDeHora(h),
        p_resultado: "escolha",
      });
  }
  const entradaPendente =
    ((service && servicoDefinido && !equipeDefinida && !direto) ||
      (time && (!equipeDefinida || !servicoDefinido))) &&
    opcoes.length > 0;
  const etapas = useBookingSteps({
    staff: equipeDefinida,
    service: servicoDefinido,
    when: Boolean(horario),
    fixedStaff: Boolean(direto),
    serviceFirst: porServico,
    orientarNaEntrada: Boolean(entradaPendente),
  });
  const selecaoNoDestino = {
    loja,
    barber: equipeDefinida ? profissional : undefined,
    equipe: equipeDefinida && !direto && !turnoAtual,
    turno: equipeDefinida ? turnoAtual : undefined,
    service: servicoDefinido ? servico?.id : undefined,
    day: equipeDefinida && servicoDefinido ? dia : undefined,
    time: horario ? hora : undefined,
  };
  const acesso = acessoAoAgendamento(selecaoNoDestino);
  const [entrando, setEntrando] = useState(false);
  const trava = useRef(false);
  const cliente = conta.session?.user.id;
  const [erroPrazo, avisarPrazo] = useState<FalhaPublica | null>(null);
  const [resultado, concluir] = useState<{
    cliente: string;
    loja: string;
    revisao?: number;
    ticket: TicketData | null;
  } | null>(null);
  useAtualizacao({
    contexto: JSON.stringify([marca.id, cliente, profissional, servico?.id, dia, hora]),
    ocupado: entrando,
    agenda: true,
    edicao: Boolean(!resultado && horario),
  });
  const { vinculo, confirmar } = useConfirmarNaVitrine({
    host,
    loja: marca.id,
    slug: loja,
    conta,
    revisando: Boolean(horario && escolha && !resultado),
  });
  const podeConfirmar = Boolean(cliente && vinculo.data?.acao === "confirmar" && !vinculo.isError);
  const produtos = useOfertas({
    loja: marca.id,
    usuario: podeConfirmar && !resultado ? cliente : null,
    servico: escolha?.servico,
    profissional: escolha?.profissional,
    inicio: horario?.toISOString(),
  });
  const aguardando =
    entrando ||
    conta.loading ||
    Boolean(cliente && (vinculo.isPending || (vinculo.isError && vinculo.isFetching)));
  const rotulo = entrando
    ? t("booking.booking")
    : aguardando
      ? t("bookings.checking")
      : !cliente
        ? t("rapido.entrarConfirmar")
        : vinculo.isError
          ? t("common.retry")
          : podeConfirmar
            ? t("site.agendar")
            : t("rapido.continuar");
  const recado =
    cliente && vinculo.isError ? (
      <p role="alert">{t("booking.errorShopUnavailable")}</p>
    ) : (
      podeConfirmar && vinculo.data?.recado && <p className="text-sm">{vinculo.data.recado}</p>
    );
  // A falha precisa continuar visível quando a vaga perdida é removida da seleção.
  useEffect(() => {
    if (hora) avisarPrazo(null);
  }, [hora, dia, profissional, servico?.id]);
  useEffect(() => avisarPrazo(null), [cliente, marca.id]);
  useEffect(() => {
    if (
      resultado &&
      (resultado.cliente !== cliente ||
        resultado.loja !== marca.id ||
        resultado.revisao !== revisaoEscolha)
    )
      concluir(null);
  }, [cliente, resultado, marca.id, revisaoEscolha]);
  if (novaEscolha) {
    // Aplica o clique na vitrine sem remontar a agenda nem perder escolhas compatíveis.
    setRevisaoAplicada(revisaoEscolha);
    const compativeis = opcoes.filter((opcao) => opcao.profissional === barber);
    if (service && barber && compativeis.some((o) => o.servico === service)) {
      escolherProfissional({ slug: barber });
      escolherServico(service);
      definirHora(undefined);
    } else if (barber && service) {
      // Um trabalho retirado nunca migra em silêncio para outro profissional.
      escolherProfissional(compativeis.length ? { slug: barber } : null);
      escolherServico(undefined);
      definirHora(undefined);
    } else if (service) {
      const id = opcoes.some((opcao) => opcao.servico === service) ? service : undefined;
      if (id !== idServico) {
        escolherServico(id);
        if (
          escolhido &&
          !opcoes.some((opcao) => opcao.profissional === escolhido.slug && opcao.servico === id)
        ) {
          escolherProfissional(null);
        }
        definirHora(undefined);
      }
    } else if (barber && compativeis.length && day && time && datas.includes(day)) {
      escolherProfissional({ slug: barber });
      if (!compativeis.some((opcao) => opcao.servico === idServico)) escolherServico(undefined);
      definirDia(day);
      definirHora(time);
    } else if (barber !== escolhido?.slug) {
      escolherProfissional(
        barber && compativeis.length
          ? { slug: barber, turno: barber === profissional ? turnoAtual : undefined }
          : null,
      );
      if (!compativeis.some((opcao) => opcao.servico === idServico)) escolherServico(undefined);
      // Um atalho de hoje pode anteceder a escolha da pessoa. Uma troca nunca leva o horário da outra.
      if (
        !equipeNoSite ||
        escolhido ||
        !barber ||
        !vitrine ||
        dia !== vitrine.today.date ||
        !vitrine.staff.some((m) => m.booking_slug === barber && hora && m.free_today.includes(hora))
      )
        definirHora(undefined);
    }
    etapas.advance(false);
  }

  async function continuar() {
    if (
      trava.current ||
      aguardando ||
      resultado ||
      !escolha ||
      !servico ||
      !horario ||
      !profissional
    )
      return;
    if (cliente && vinculo.isError) {
      void vinculo.refetch();
      return;
    }
    if (conta.currentSession.current?.user.id !== cliente) return;
    trava.current = true;
    setEntrando(true);
    avisarPrazo(null);
    try {
      if (cliente && podeConfirmar) {
        medir(marca.id, "revisao");
        const resposta = await confirmar(
          escolha,
          horario.toISOString(),
          Boolean(direto),
          turnoAtual,
          produtos.itens,
        );
        if (conta.currentSession.current?.user.id !== cliente) return;
        if ("falha" in resposta) {
          if (resposta.falha === "booking.uncertainTitle") {
            concluir({ cliente, loja: marca.id, revisao: revisaoEscolha, ticket: null });
          } else {
            avisarPrazo(resposta.falha);
            if (resposta.falha === "prod.revisar") {
              produtos.limpar();
              return;
            }
            if (resposta.falha === "rodizio.mudou") escolherProfissional(null);
            definirHora(undefined);
            void grade.refetch();
          }
          return;
        }
        produtos.limpar();
        concluir({
          cliente,
          loja: marca.id,
          revisao: revisaoEscolha,
          ticket: {
            startsAt: resposta.reserva.starts_at,
            endsAt: resposta.reserva.ends_at,
            priceCents: resposta.reserva.booked_price_cents,
            serviceName: servico.name,
            serviceIcon: servico.icon,
            staffName: escolha.pessoa,
            staffPhoto: escolha.foto,
            staffId: resposta.reserva.staff_id,
            showStaffAvatar: !direto,
          },
        });
        definirHora(undefined);
        return;
      }
      // Visitantes ainda precisam entrar e confirmar. Quem não é cliente passa
      // pelo vínculo no painel. O retorno de um link nunca grava uma reserva.
      await garantirPrazo({
        loja: marca.id,
        servico: servico.id,
        slug: profissional,
        host,
        inicio: horario.toISOString(),
      });
      medir(marca.id, cliente ? "revisao" : "identificacao");
      guardarEscolhas();
      if (cliente) {
        await navigate({ to: "/app", search: buscaAgenda(selecaoNoDestino) });
      } else {
        await navigate({ to: "/auth", search: acesso });
      }
    } catch (e) {
      avisarPrazo(motivoPrazo(e));
      void grade.refetch();
    } finally {
      trava.current = false;
      setEntrando(false);
    }
  }
  function guardarEscolhas() {
    const selecao: RetornoAgendaPublica = {
      lojaId: marca.id,
      endereco,
      dia,
      profissional: horario && profissional ? { slug: profissional, turno: turnoAtual } : escolhido,
      servico: horario ? servico?.id : idServico,
      porServico,
      hora: horario ? hora : undefined,
    };
    try {
      // Voltar recupera só as escolhas desta entrada do histórico e desta loja.
      window.history.replaceState({ ...window.history.state, agendaPublica: selecao }, "");
    } catch {
      // O login continua normalmente se o navegador restringir o histórico.
    }
  }
  const estilo = brandVariables(
    marca.primary_color,
    marca.accent_color,
    marca.font_family,
    marca.custom_font_url,
    marca.header_font_weight,
    marca.header_font_style,
    catalogo.cantos,
  );
  const dinheiro = (valor: number) =>
    (valor / 100).toLocaleString(intlLocale, {
      style: "currency",
      currency: "BRL",
      currencyDisplay: "narrowSymbol",
    });
  function termos(id: string) {
    const opcao = ofertasDoProfissional.get(id) ?? opcoes.find((o) => o.servico === id)!;
    return { price_cents: opcao.preco, duration_minutes: opcao.duracao };
  }
  const membro = membros[indiceMembro]?.member;
  const quando = horario
    ? formatShopDate(
        horario,
        fuso,
        { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
        intlLocale,
      )
    : undefined;
  const passoEquipe = (
    <StepCard
      {...etapas.card("staff")}
      title={t("booking.staff")}
      summary={equipeDefinida ? membro?.display_name : undefined}
    >
      <StaffChoices
        choices={membros}
        selectedIndex={indiceMembro}
        view="list"
        className="booking-equipe-publica"
        anyOption={false}
        anyActive={false}
        favoriteId={null}
        suggested={Boolean(turnoAtual)}
        onPick={(i) => {
          medir(marca.id, "profissional");
          const slug = equipe[i].profissional;
          if (escolhido && slug !== escolhido.slug) definirHora(undefined);
          escolherProfissional({
            slug,
            turno: slug === profissional ? turnoAtual : undefined,
          });
          if (idServico && !opcoes.some((o) => o.profissional === slug && o.servico === idServico))
            escolherServico(undefined);
          etapas.advance();
        }}
      />
    </StepCard>
  );
  const itensServico = (
    <ServiceChoices
      services={servicos}
      selectedIndex={servico ? servicos.indexOf(servico) : -1}
      view={!vitrine && expandida ? "grid" : "list"}
      termsFor={(s) => termos(s.id)}
      formatMoney={dinheiro}
      suggested={sugerirServico}
      onPick={(i) => {
        medir(marca.id, "servico");
        const id = servicos[i].id;
        if (idServico && id !== idServico) definirHora(undefined);
        const atendeServico =
          escolhido &&
          opcoes.some((opcao) => opcao.profissional === escolhido.slug && opcao.servico === id);
        if (porServico && escolhido && !atendeServico) {
          escolherProfissional(null);
        }
        escolherServico(id);
        if (vitrine) orientar(!equipeDefinida ? "va-equipe" : "va-dia");
        else etapas.advance(true, porServico && !direto && !atendeServico ? "staff" : undefined);
      }}
    />
  );
  const passoServico = (
    <StepCard
      {...etapas.card("service")}
      title={t("booking.service")}
      summary={servicoDefinido ? servico?.name : undefined}
    >
      {itensServico}
    </StepCard>
  );
  const pedidoEncaixe =
    gradeConferida &&
    !grade.isPaused &&
    !horario &&
    cliente &&
    escolha &&
    servico &&
    profissional ? (
      <PedidoEncaixe
        loja={marca.id}
        cliente={cliente}
        servico={servico.id}
        profissional={profissional}
        dia={dia}
        ultimoDia={catalogo.fim}
        nome={`${servico.name} · ${escolha.pessoa}`}
      />
    ) : null;
  const itensData = (
    <BookingDateChoices
      expandedBooking={expandida}
      bookingDayKeys={datas}
      selectedDay={dia}
      shopTimeZone={fuso}
      closedWeekdays={fechados}
      pickDay={(d) => {
        procurarDia(d);
        if (d !== dia) definirHora(undefined);
        definirDia(d);
        if (vitrine) orientar("va-horas");
      }}
    >
      <div id="va-horas" className="va-etapa">
        <TimeGrid
          state={
            grade.isError || grade.isPaused
              ? "error"
              : grade.isPending || conferindoHorario
                ? "loading"
                : horarios.length
                  ? "ready"
                  : "empty"
          }
          notice={
            gradeConferida && hora && !horario ? (
              <Notice tone="warning" title={t("booking.slotGoneAny", { time: hora })} />
            ) : null
          }
          onRetry={() => void grade.refetch()}
          slots={horarios}
          selectedIso={horario?.toISOString() ?? null}
          onSelect={(iso) => {
            const h = grade.data?.[horarios.findIndex((h) => h.toISOString() === iso)];
            observarHora(h);
            definirHora(h);
            if (vitrine) orientar("va-resumo");
            else etapas.advance();
          }}
          timeZone={fuso}
          mayOpen={[]}
          empty={{
            closed: fechados?.has(weekdayForDateKey(dia)) ?? false,
            onChangeStaff:
              vitrine && !direto
                ? () => orientar("va-equipe")
                : !direto && equipe.length > 1
                  ? () => etapas.open("staff")
                  : undefined,
          }}
        />
        {pedidoEncaixe}
      </div>
    </BookingDateChoices>
  );
  if (
    resultado &&
    cliente === resultado.cliente &&
    marca.id === resultado.loja &&
    resultado.revisao === revisaoEscolha
  ) {
    const verHorarios = () =>
      void navigate({ to: "/app", search: { ...buscaAgenda({ loja }), tab: "reservas" } });
    return (
      <div className="resultado-vitrine mx-auto w-full max-w-xl space-y-4">
        {resultado.ticket ? (
          <>
            <BookingDone
              title={t("booking.reserved")}
              variosHorarios={false}
              data={resultado.ticket}
              now={new Date()}
              timeZone={fuso}
              onSeeBookings={verHorarios}
              onAnother={() => {
                concluir(null);
                escolherServico(undefined);
                if (!direto) escolherProfissional(null);
                void grade.refetch();
                orientar(direto ? "va-servicos" : "va-equipe");
              }}
            />
            <AtivarChave />
          </>
        ) : (
          <div className="space-y-3" role="alert">
            <h3 className="font-bold">{t("booking.uncertainTitle")}</h3>
            <p>{t("booking.uncertainHint", { aba: t("nav.booking") })}</p>
            <button type="button" className="action-button action-confirm" onClick={verHorarios}>
              {t("booking.trackOne")}
            </button>
          </div>
        )}
      </div>
    );
  }
  const revisao = horario && escolha && servico && (
    <BookingReview
      ticket={{
        startsAt: horario.toISOString(),
        serviceName: servico.name,
        serviceIcon: servico.icon,
        staffName: escolha.pessoa,
        staffId: profissional,
        staffPhoto: escolha.foto,
        showStaffAvatar: !direto,
      }}
      now={new Date()}
      timeZone={fuso}
      duration={escolha.duracao}
      price={dinheiro(escolha.preco)}
      buttonLabel={rotulo}
      buttonIcon={podeConfirmar ? CalendarCheck : LogIn}
      busy={aguardando}
      onConfirm={() => void continuar()}
    >
      {recado}
      <Ofertas selecao={produtos} preco={escolha.preco} ocupado={aguardando} />
    </BookingReview>
  );

  if (vitrine && !opcoes.length)
    return (
      <div className="painel">
        <p className="folha" role="status">
          {t(direto ? "cust.staffLinkUnavailable" : "booking.noServices")}
        </p>
      </div>
    );
  if (vitrine) {
    const mudarDia = (d: string) => {
      if (!datas.includes(d)) return;
      procurarDia(d);
      if (d !== dia) definirHora(undefined);
      definirDia(d);
      orientar(!equipeDefinida ? "va-equipe" : !servicoDefinido ? "va-servicos" : "va-horas");
    };
    const faixas = [
      ["booking.morning", Sunrise, 0, 12],
      ["booking.afternoon", Sun, 12, 18],
      ["booking.evening", Moon, 18, 24],
    ] as const;
    const pronto = equipeDefinida && servicoDefinido;
    const limpar = () => {
      pedirDia(null);
      definirHora(undefined);
      definirDia(primeiroDia);
      escolherServico(undefined);
      if (!direto) escolherProfissional(null);
      orientar(direto ? "va-servicos" : "va-equipe");
    };
    return (
      <div className="painel" inert={entrando} aria-busy={entrando}>
        <PainelEquipe
          voltarEquipe={equipeNoSite && !direto ? () => orientar("va-equipe") : undefined}
          equipe={equipe}
          fixo={direto}
          selecionado={escolhido?.slug}
          sugerido={turnoAtual ? profissional : undefined}
          horaAtalho={dia === vitrine.today.date ? hora : undefined}
          servico={idServico}
          marcar={(slug) => {
            if (direto) return;
            if (slug && slug !== escolhido?.slug) medir(marca.id, "profissional");
            if (!slug || slug === escolhido?.slug) {
              escolherProfissional(null);
              definirHora(undefined);
              return;
            }
            if (
              (escolhido && escolhido.slug !== slug) ||
              (hora &&
                dia === vitrine.today.date &&
                !vitrine.staff.some((m) => m.booking_slug === slug && m.free_today.includes(hora)))
            )
              definirHora(undefined);
            const manter =
              idServico && opcoes.some((o) => o.profissional === slug && o.servico === idServico);
            if (!manter) escolherServico(undefined);
            escolherProfissional({ slug, turno: slug === profissional ? turnoAtual : undefined });
            orientar(manter ? "va-dia" : "va-servicos");
          }}
        />
        <ServicosAgenda
          servicos={servicos.map((item) => ({ ...item, ...termos(item.id) }))}
          selecionado={idServico}
          dinheiro={dinheiro}
          escolher={(id) => {
            if (id) medir(marca.id, "servico");
            if (idServico && id !== idServico) definirHora(undefined);
            escolherServico(id);
            if (!id) {
              definirHora(undefined);
              return;
            }
            orientar(!equipeDefinida ? "va-equipe" : "va-dia");
          }}
        >
          <ProximaVagaVitrine
            data={vitrine}
            atual={atual}
            habilitados={equipe.map((m) => m.profissional)}
            profissional={direto ?? escolhido?.slug}
            dia={dia}
            estado={
              !idServico
                ? "geral"
                : !equipeDefinida
                  ? "profissional"
                  : grade.isError || grade.isPaused
                    ? "erro"
                    : !gradeConferida
                      ? "carregando"
                      : "grade"
            }
            grade={gradeConferida ? grade.data : []}
            horaAtalho={pronto || dia === vitrine.today.date ? hora : undefined}
            atualizar={() => void grade.refetch()}
            proximo={(h) => {
              if (!h) {
                definirHora(undefined);
                return;
              }
              if (pronto) {
                if (!gradeConferida || !grade.data.includes(h)) return;
                observarHora(h);
                definirHora(h);
                orientar("va-resumo");
                return;
              }
              if (!datas.includes(vitrine.today.date)) return;
              observarHora(h);
              definirDia(vitrine.today.date);
              definirHora(h);
              orientar(equipeDefinida ? "va-servicos" : "va-equipe");
            }}
          />
        </ServicosAgenda>
        <DatasAgenda
          datas={datas}
          dia={dia}
          hoje={vitrine.today.date}
          fechados={fechados}
          mudarDia={mudarDia}
          limpar={limpar}
        >
          {!pronto ? (
            <p>{t("booking.timesNeedChoice")}</p>
          ) : grade.isError || grade.isPaused ? (
            <button onClick={() => void grade.refetch()}>{t("booking.refreshTimes")}</button>
          ) : grade.isPending || conferindoHorario ? (
            <p role="status" aria-busy="true">
              {t("booking.loadingTimes")}
            </p>
          ) : !grade.data.length ? (
            <p role="status">{hora ? t("booking.slotGoneAny", { time: hora }) : t("bk.noSlots")}</p>
          ) : (
            <>
              {hora && !horario && <p role="status">{t("booking.slotGoneAny", { time: hora })}</p>}
              <div className="periodos">
                {faixas.map(([chave, Icon, de, ate]) => {
                  const vagas = grade.data.filter(
                    (h) => Number(h.slice(0, 2)) >= de && Number(h.slice(0, 2)) < ate,
                  );
                  return (
                    <div className={vagas.length ? "faixa" : "faixa sem"} key={chave}>
                      <h3>
                        <Icon />
                        {t(chave)}
                      </h3>
                      {vagas.length ? (
                        <div className="horas">
                          {vagas.map((h) => (
                            <button
                              key={h}
                              className="hora"
                              aria-pressed={hora === h}
                              type="button"
                              onClick={() => {
                                observarHora(h);
                                definirHora(h);
                                orientar("va-resumo");
                              }}
                            >
                              {h.slice(0, 5)}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span>{t("agenda.sem")}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {pedidoEncaixe}
        </DatasAgenda>
        {erroPrazo && (
          <p role="alert" className="font-semibold text-destructive">
            {t(erroPrazo)}
          </p>
        )}
        {hora && horario && escolha && servico && (
          <section className="final va-etapa" id="va-resumo" aria-label={t("booking.summaryAria")}>
            <FichaAgenda
              foto={escolha.foto}
              servico={servico.name}
              profissional={escolha.pessoa}
              preco={dinheiro(escolha.preco)}
              dia={dia}
              hora={hora}
              duracao={escolha.duracao}
            />
            {recado}
            <Ofertas selecao={produtos} preco={escolha.preco} ocupado={aguardando} />
            <button
              type="button"
              className="principal"
              disabled={aguardando}
              onClick={() => void continuar()}
            >
              {rotulo}
              {podeConfirmar ? <CalendarCheck aria-hidden /> : <ArrowRight aria-hidden />}
            </button>
          </section>
        )}
      </div>
    );
  }
  const passos = (
    <div className="space-y-3" inert={entrando} aria-busy={entrando}>
      {!opcoes.length ? (
        <EmptyState
          variant="plain"
          title={t(direto ? "cust.staffLinkUnavailable" : "booking.noServices")}
        />
      ) : (
        <>
          {direto && membro && !naPagina && (
            <BookingProfessionalCard
              name={membro.display_name}
              photo={membro.avatar_url}
              seed={direto}
            />
          )}
          {porServico && passoServico}
          {!direto && passoEquipe}
          {!porServico && passoServico}

          <StepCard {...etapas.card("when")} title={t("booking.step.when")} summary={quando}>
            {itensData}
          </StepCard>

          <StepCard {...etapas.card("review")} title={t("booking.step.review")}>
            {erroPrazo && (
              <p role="alert" className="font-semibold text-destructive">
                {t(erroPrazo)}
              </p>
            )}
            {revisao}
          </StepCard>
        </>
      )}
    </div>
  );
  if (naPagina) return passos;

  return (
    <WorkspaceFrame
      className={`arena-workspace customer-workspace agenda-visitante bg-background text-foreground font-sans selection:bg-primary/20 ${brandFontScopeClass(marca.font_scope)} ${brandCornerClass(catalogo.cantos)} ${marca.floating_chrome ? "brand-chrome-floating" : ""}`}
      style={estilo as CSSProperties}
    >
      <BrandRootVariables vars={estilo} />
      <FontesDaPagina
        shopId={marca.id}
        url={marca.custom_font_url}
        familia={marca.font_family}
        peso={marca.header_font_weight}
        estilo={marca.header_font_style}
      />
      <header className="workspace-header-grid brand-header sticky top-0 z-30 bg-card border-b border-border/50 p-4 flex items-center justify-between gap-2">
        <a href="/" className="marca-da-barbearia flex-1">
          <span
            className="brand-header-logo-wrap quadro-logo-loja"
            style={
              marca.logo_background_color
                ? { backgroundColor: marca.logo_background_color }
                : undefined
            }
          >
            {marca.logo_url ? (
              <img src={enderecoPublicoDaLogo(marca.logo_url)} alt="" />
            ) : (
              <SeloBarbearia lojaId={marca.id} tema={marca} nome={marca.nome} tamanho={44} />
            )}
          </span>
          <div className="@container flex min-w-0 flex-1 flex-col justify-center">
            <h1 className="nome-da-barbearia brand-header-title text-sm font-bold tracking-tight leading-tight">
              {marca.nome}
            </h1>
            {marca.tagline && (
              <p className="mt-1 hidden truncate text-[11px] font-medium text-primary @min-[5.5rem]:block">
                {marca.tagline}
              </p>
            )}
          </div>
        </a>
        <div className="workspace-header-actions flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle className="max-[359px]:hidden" />
          <Link
            className="action-button"
            to="/auth"
            search={acesso}
            onClick={() => {
              medir(marca.id, "identificacao");
              guardarEscolhas();
            }}
          >
            <LogIn className="size-4" aria-hidden />
            {t("auth.submit.signin")}
          </Link>
        </div>
      </header>
      <main className="p-4 max-w-xl mx-auto customer-main-wide">
        <Medicao loja={marca.id} slug={direto} agenda />
        <div className="booking-flow space-y-4">
          <div className="workspace-section-title app-section-title">
            <WorkspaceHeading>
              <Calendar />
              <h2 className="brand-content-title">{t("booking.title")}</h2>
            </WorkspaceHeading>
          </div>
          {passos}
        </div>
      </main>
    </WorkspaceFrame>
  );
}
