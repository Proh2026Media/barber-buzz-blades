import type { ReactNode } from "react";
import {
  Calendar,
  Scissors,
  Check,
  ChevronRight,
  RotateCcw,
  Clock,
  Tag,
  Timer,
} from "lucide-react";
import { CalendarioVitrine } from "../CalendarioVitrine";
import { useI18n } from "@/lib/i18n";
import { weekdayForDateKey } from "@/lib/shop/appointments";
import { ilustracaoDoServico } from "@/lib/shop/modelos-servico";
import { DescricaoServico } from "@/components/ui/DescricaoServico";
import { ServiceIcon } from "@/components/ui/service-icon";
import { StaffPhoto } from "@/components/ui/staff-photo";

// A vitrine e a conta compartilham a apresentação, sem compartilhar sessão nem consultar dados aqui.
type Servico = {
  id: string;
  name: string;
  icon: string | null;
  description?: string | null;
  duration_minutes: number;
  price_cents: number;
};
export function ServicosAgenda({
  servicos,
  selecionado,
  sugerido,
  dinheiro,
  escolher,
  controle,
  aviso,
  children,
  grade,
  descricao,
}: {
  servicos: Servico[];
  selecionado?: string | null;
  sugerido?: string;
  dinheiro: (valor: number) => string;
  escolher: (id?: string) => void;
  controle?: ReactNode;
  aviso?: ReactNode;
  children?: ReactNode;
  grade?: boolean;
  descricao?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="escolhas">
      <section className="servicos folha va-etapa" id="va-servicos">
        <div className="linha">
          <h2>
            <Scissors />
            {t("shopLanding.servicesTitle")}
          </h2>
          {controle}
        </div>
        {aviso}
        <div className="lista" data-grade={grade || undefined}>
          {servicos.map((item) => {
            const ativo = selecionado === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="servico"
                aria-pressed={ativo}
                onClick={() => escolher(ativo ? undefined : item.id)}
              >
                <span className="arte">
                  <ServiceIcon icon={ilustracaoDoServico(item.name, item.icon)} />
                </span>
                <span>
                  <strong>{item.name}</strong>
                  {sugerido === item.id && <small>{t("booking.suggested")}</small>}
                  {descricao && <DescricaoServico nome={item.name} descricao={item.description} />}
                  <small>{item.duration_minutes} min</small>
                </span>
                <b>{dinheiro(item.price_cents)}</b>
                {ativo ? <Check /> : <ChevronRight />}
              </button>
            );
          })}
        </div>
      </section>
      {children}
    </div>
  );
}

const dataLocal = (intlLocale: string, d: string, op: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(intlLocale, { ...op, timeZone: "UTC" }).format(
    new Date(d + "T12:00:00Z"),
  );

export function DatasAgenda({
  datas,
  dia,
  hoje,
  fechados,
  mudarDia,
  limpar,
  children,
}: {
  datas: string[];
  dia: string;
  hoje: string;
  fechados?: ReadonlySet<number> | null;
  mudarDia: (d: string) => void;
  limpar: () => void;
  children: ReactNode;
}) {
  const { t, intlLocale } = useI18n();
  const dias = datas.filter((d) => !fechados?.has(weekdayForDateKey(d)));
  const inicio = Math.max(0, Math.min(Math.floor(dias.indexOf(dia) / 9) * 9, dias.length - 9));
  const janela = dias.slice(inicio, inicio + 9);
  const mes =
    janela.length && janela[0].slice(0, 7) !== janela[janela.length - 1].slice(0, 7)
      ? dataLocal(intlLocale, janela[0], { month: "short" }) +
        " / " +
        dataLocal(intlLocale, janela[janela.length - 1], { month: "short", year: "numeric" })
      : dataLocal(intlLocale, janela[0] ?? dia, { month: "long", year: "numeric" });

  return (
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
            aria-label={dataLocal(intlLocale, d, { dateStyle: "full" })}
            aria-pressed={dia === d}
            onClick={() => mudarDia(d)}
          >
            <span>{dataLocal(intlLocale, d, { weekday: "short" })}</span>
            <b>{d.slice(-2)}</b>
          </button>
        ))}
      </div>
      <div className="par">
        <CalendarioVitrine dia={dia} dias={dias} mudarDia={mudarDia} />
        <div>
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
            {dia === hoje
              ? t("booking.today")
              : dataLocal(intlLocale, dia, { day: "numeric", month: "short" })}
          </span>
        </div>
        {children}
      </section>
    </section>
  );
}

export function FichaAgenda({
  foto,
  servico,
  profissional,
  preco,
  dia,
  hora,
  duracao,
  rotuloDia,
  icone,
}: {
  foto?: string | null;
  servico: string;
  profissional: string;
  preco?: string | null;
  dia: string;
  hora: string;
  duracao?: number;
  rotuloDia?: string;
  icone?: string | null;
}) {
  const { intlLocale } = useI18n();
  return (
    <div className="ficha">
      <div className="fichaTopo">
        <span className="mini">
          <StaffPhoto src={foto} fallback={icone ? <ServiceIcon icon={icone} /> : <Scissors />} />
        </span>
        <div className="fichaNome">
          <strong className="brand-content-title">{servico}</strong>
          <span>{profissional}</span>
        </div>
        {preco && (
          <b className="precoEscolha">
            <Tag />
            {preco}
          </b>
        )}
      </div>
      <div className="fichaQuando">
        <span>
          <Calendar />
          {rotuloDia ??
            dataLocal(intlLocale, dia, { weekday: "short", day: "numeric", month: "short" })}
        </span>
        <b>
          <Clock />
          {hora}
        </b>
        {duracao != null && (
          <span>
            <Timer />
            {duracao} min
          </span>
        )}
      </div>
    </div>
  );
}
