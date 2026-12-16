import { ilustracaoDoServico } from "@/lib/shop/modelos-servico";
import { ServiceIcon } from "@/components/ui/service-icon";
import { StaffPhoto } from "@/components/ui/staff-photo";
import { EquipeVitrine } from "@/features/marketing/EquipeVitrine";
import type { LandingData } from "@/features/marketing/shop-landing";
import { useCatalogoAgendaPublica, type Catalogo } from "./booking/catalogo-publico";
import { enderecoPublicoDaLogo } from "@/lib/shop/logo-publica";
import { useRegrasAgenda, useVezAgenda } from "./booking/sugestoes";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  LogIn,
  RotateCcw,
  Check,
  ChevronRight,
  Scissors,
  Clock,
  Tag,
  Timer,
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
  atual,
  ...contexto
}: Contexto & {
  host: string;
  lojaId: string;
  voltarAVitrine?: () => void;
  revisaoEscolha?: number;
}) {
  const { t } = useI18n();
  const { session } = useAuthSession();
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
          atual={atual}
          host={host}
          catalogo={catalogo.data}
          naPagina
          revisaoEscolha={revisaoEscolha}
          comSessao={Boolean(session)}
        />
      ) : (
        <LoadingState variant="cards" count={2} label={t("booking.loadingCatalog")} />
      )}
    </section>
  );
}

export function AgendamentoPublico(contexto: Contexto) {
  const { t } = useI18n();
  const host = window.location.hostname;
  const catalogo = useCatalogoAgendaPublica(host, contexto.loja);
  if (catalogo.isError)
    return <Abertura erro={t("shopLanding.errorTitle")} tentar={() => void catalogo.refetch()} />;
  if (catalogo.data === null)
    return <Navigate to="/auth" replace search={acessoAoAgendamento(contexto)} />;
  if (!catalogo.data) return <Abertura />;
  return <AgendaDaLoja {...contexto} host={host} catalogo={catalogo.data} />;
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
  atual = true,
  naPagina = false,
  comSessao = false,
  revisaoEscolha,
}: Contexto & {
  host: string;
  catalogo: Catalogo;
  naPagina?: boolean;
  comSessao?: boolean;
  revisaoEscolha?: number;
}) {
  const { t, intlLocale } = useI18n();
  const navigate = useNavigate();
  const calendario = useRef<HTMLDialogElement>(null);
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
  const porServico = Boolean(
    naPagina && escolhaEditavel && (service || (!barber && retorno?.porServico)),
  );
  const [escolhido, escolherProfissional] = useState<RetornoAgendaPublica["profissional"]>(() => {
    if (retorno) return retorno.profissional;
    return barber && opcoes.some((o) => o.profissional === barber) ? { slug: barber, turno } : null;
  });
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
  const grade = useQuery({
    queryKey: ["horarios-publicos", host, servico?.id, profissional, dia],
    enabled: equipeDefinida && servicoDefinido && Boolean(escolha),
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
  const horarios = useMemo(
    () => (grade.data ?? []).map((h) => shopDateTime(dia, h, fuso)),
    [grade.data, dia, fuso],
  );
  const conferindoHorario = Boolean(hora && !grade.isFetchedAfterMount);
  const gradeConferida = equipeDefinida && servicoDefinido && grade.isSuccess && !conferindoHorario;
  const posicao = gradeConferida ? grade.data.indexOf(hora ?? "") : -1;
  const horario = horarios[posicao];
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

  if (novaEscolha) {
    // Aplica o clique na vitrine sem remontar a agenda nem perder escolhas compatíveis.
    setRevisaoAplicada(revisaoEscolha);
    const compativeis = opcoes.filter((opcao) => opcao.profissional === barber);
    if (service) {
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
      escolherProfissional(barber && compativeis.length ? { slug: barber } : null);
      if (!compativeis.some((opcao) => opcao.servico === idServico)) escolherServico(undefined);
      definirHora(undefined);
    }
    etapas.advance(false);
  }

  async function continuar() {
    if (entrando) return;
    guardarEscolhas();
    setEntrando(true);
    try {
      if (comSessao) {
        await navigate({ to: "/app", search: buscaAgenda(selecaoNoDestino) });
      } else {
        await navigate({ to: "/auth", search: acesso });
      }
    } finally {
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
  function orientar(id: string) {
    requestAnimationFrame(() => {
      const bloco = document.getElementById(id);
      if (!bloco) return;
      const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
      bloco.scrollIntoView({
        block: bloco.clientHeight > innerHeight ? "start" : "center",
        behavior: reduzir ? "instant" : "smooth",
      });
      bloco.setAttribute("data-realce", "");
      window.setTimeout(() => bloco.removeAttribute("data-realce"), 1200);
    });
  }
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
  const itensData = (
    <BookingDateChoices
      expandedBooking={expandida}
      bookingDayKeys={datas}
      selectedDay={dia}
      shopTimeZone={fuso}
      closedWeekdays={fechados}
      pickDay={(d) => {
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
            definirHora(grade.data?.[horarios.findIndex((h) => h.toISOString() === iso)]);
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
      </div>
    </BookingDateChoices>
  );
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
      buttonLabel={t(comSessao ? "rapido.continuar" : "rapido.entrarConfirmar")}
      buttonIcon={LogIn}
      busy={entrando}
      onConfirm={() => void continuar()}
    />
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
    const dataLocal = (d: string, op: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(intlLocale, { ...op, timeZone: "UTC" }).format(
        new Date(d + "T12:00:00Z"),
      );
    const dias = datas.filter((d) => !fechados?.has(weekdayForDateKey(d)));
    const inicio = Math.max(0, Math.min(Math.floor(dias.indexOf(dia) / 9) * 9, dias.length - 9));
    const janela = dias.slice(inicio, inicio + 9);
    const mes =
      janela.length && janela[0].slice(0, 7) !== janela[janela.length - 1].slice(0, 7)
        ? dataLocal(janela[0], { month: "short" }) +
          " / " +
          dataLocal(janela[janela.length - 1], { month: "short", year: "numeric" })
        : dataLocal(janela[0] ?? dia, { month: "long", year: "numeric" });
    const mudarDia = (d: string) => {
      if (!datas.includes(d)) return;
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
      definirHora(undefined);
      definirDia(primeiroDia);
      escolherServico(undefined);
      if (!direto) escolherProfissional(null);
      orientar(direto ? "va-servicos" : "va-equipe");
    };
    return (
      <div className="painel">
        <EquipeVitrine
          data={vitrine}
          equipe={equipe}
          atual={atual}
          fixo={direto}
          selecionado={escolhido?.slug}
          sugerido={turnoAtual ? profissional : undefined}
          horaAtalho={dia === vitrine.today.date ? hora : undefined}
          servico={idServico}
          marcar={(slug) => {
            if (direto) return;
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
          verDias={() => orientar("va-dia")}
          proximo={(h) => {
            if (!h) {
              definirHora(undefined);
              return;
            }
            if (!datas.includes(vitrine.today.date)) return;
            definirDia(vitrine.today.date);
            definirHora(h);
            orientar(equipeDefinida ? "va-servicos" : "va-equipe");
          }}
        />
        <div className="escolhas">
          <section className="servicos folha va-etapa" id="va-servicos">
            <div className="linha">
              <h2>
                <Scissors />
                {t("shopLanding.servicesTitle")}
              </h2>
            </div>
            <div className="lista">
              {servicos.map((item) => {
                const preco = termos(item.id);
                const ativo = idServico === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="servico"
                    aria-pressed={ativo}
                    onClick={() => {
                      if (idServico && item.id !== idServico) definirHora(undefined);
                      escolherServico(ativo ? undefined : item.id);
                      if (ativo) {
                        definirHora(undefined);
                        return;
                      }
                      orientar(!equipeDefinida ? "va-equipe" : "va-dia");
                    }}
                  >
                    <span className="arte">
                      <ServiceIcon icon={ilustracaoDoServico(item.name, item.icon)} />
                    </span>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{preco.duration_minutes} min</small>
                    </span>
                    <b>{dinheiro(preco.price_cents)}</b>
                    {ativo ? <Check /> : <ChevronRight />}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
        <section className="agenda folha va-etapa" id="va-dia">
          <div className="linha">
            <h2>
              <Calendar />
              {t("booking.date")}
            </h2>
            <span>{mes}</span>
          </div>
          <div className="datas">
            {janela.map((d) => (
              <button
                key={d}
                type="button"
                className="dia"
                aria-label={dataLocal(d, { dateStyle: "full" })}
                aria-pressed={dia === d}
                onClick={() => mudarDia(d)}
              >
                <span>{dataLocal(d, { weekday: "short" })}</span>
                <b>{d.slice(-2)}</b>
              </button>
            ))}
          </div>
          <div className="par">
            <button
              type="button"
              className="sec"
              aria-haspopup="dialog"
              disabled={!dias.length}
              onClick={() => calendario.current?.showModal()}
            >
              <Calendar />
              {t("agenda.datas")}
            </button>
            <div>
              <dialog
                ref={calendario}
                className="calendario"
                aria-label={t("booking.pickCalendar")}
              >
                <div className="datas">
                  {dias.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="dia"
                      aria-label={dataLocal(d, { dateStyle: "full" })}
                      aria-pressed={dia === d}
                      onClick={(e) => {
                        e.currentTarget.closest("dialog")?.close();
                        mudarDia(d);
                      }}
                    >
                      {dataLocal(d, { day: "2-digit", month: "short" })}
                    </button>
                  ))}
                </div>
                <form method="dialog">
                  <button>{t("common.close")}</button>
                </form>
              </dialog>
              <button type="button" className="sec w-full" onClick={limpar}>
                <RotateCcw />
                {t("agenda.limpar")}
              </button>
            </div>
          </div>
          <section id="va-horas" className="disponiveis va-etapa">
            <div className="linha horaTop">
              <h2>
                <Clock />
                {t("agenda.horarios")}
              </h2>
              <span>
                {dia === vitrine.today.date
                  ? t("booking.today")
                  : dataLocal(dia, { day: "numeric", month: "short" })}
              </span>
            </div>
            {!pronto ? (
              <p>{t("booking.timesNeedChoice")}</p>
            ) : grade.isError || grade.isPaused ? (
              <button onClick={() => void grade.refetch()}>{t("booking.refreshTimes")}</button>
            ) : grade.isPending || conferindoHorario ? (
              <p role="status">{t("booking.loadingTimes")}</p>
            ) : (
              <>
                {hora && !horario && (
                  <p role="status">{t("booking.slotGoneAny", { time: hora })}</p>
                )}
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
          </section>
        </section>
        {horario && escolha && servico && (
          <section className="final va-etapa" id="va-resumo" aria-label={t("booking.summaryAria")}>
            <div className="ficha">
              <div className="fichaTopo">
                <span className="mini">
                  <StaffPhoto src={escolha.foto} fallback={<Scissors />} />
                </span>
                <div className="fichaNome">
                  <strong>{servico.name}</strong>
                  <span>{escolha.pessoa}</span>
                </div>
                <b className="precoEscolha">
                  <Tag />
                  {dinheiro(escolha.preco)}
                </b>
              </div>
              <div className="fichaQuando">
                <span>
                  <Calendar />
                  {dataLocal(dia, { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <b>
                  <Clock />
                  {hora}
                </b>
                <span>
                  <Timer />
                  {escolha.duracao} min
                </span>
              </div>
            </div>
            <button
              type="button"
              className="principal"
              disabled={entrando}
              onClick={() => void continuar()}
            >
              {t(comSessao ? "rapido.continuar" : "rapido.entrarConfirmar")}
              <ArrowRight />
            </button>
          </section>
        )}
      </div>
    );
  }
  const passos = (
    <div className="space-y-3">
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
          <Link className="action-button" to="/auth" search={acesso} onClick={guardarEscolhas}>
            <LogIn className="size-4" aria-hidden />
            {t("auth.submit.signin")}
          </Link>
        </div>
      </header>
      <main className="p-4 max-w-xl mx-auto customer-main-wide">
        <div className="booking-flow space-y-4">
          <div className="workspace-section-title app-section-title">
            <WorkspaceHeading>
              <Calendar />
              <h2>{t("booking.title")}</h2>
            </WorkspaceHeading>
          </div>
          {passos}
        </div>
      </main>
    </WorkspaceFrame>
  );
}
