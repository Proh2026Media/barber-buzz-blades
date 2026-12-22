import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, Loader2, Percent, User, UserPlus, Users } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  ActionResult,
  ChoiceCards,
  ChoiceChips,
  CopyField,
  Field,
  Hint,
  Notice,
  SegmentBar,
  StatusBadge,
  type ActionState,
} from "@/components/visual";
import { ROLE_ICON } from "@/features/demo/roles";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { friendlyAuthError } from "@/lib/auth/friendly-error";
import { useDevice } from "@/lib/device";
import { useI18n } from "@/lib/i18n";
import { inviteRecipient } from "@/features/shop/team-model";
import { InviteChoice } from "@/features/shop/TeamInviteEmail";
import { TempPasswordClose } from "./TempPasswordClose";
import { useTempPasswordClose } from "./use-temp-password-close";

type InviteRole = "owner" | "associate" | "employee";

type InviteResult = {
  ok?: boolean;
  email?: string;
  created?: boolean;
  temporary_password?: string | null;
  email_status?: "queued" | "skipped_test" | "failed" | "deferred";
  error?: string;
  status?: string;
  barbershop?: { name: string; slug: string };
  role?: "owner" | "partner" | "associate" | "employee";
  ownership_percent?: number | null;
};

const QUICK_SHARES = [25, 50, 75];

/**
 * Adicionar pessoa à equipe de uma barbearia: papel em cartões com o efeito, participação do
 * co-dono com atalhos e barra ao vivo, e o resultado (com a senha temporária para copiar)
 * logo acima do botão.
 */
export function InviteMemberDialog({
  open,
  onOpenChange,
  shops,
  initialShopId,
  firstOwner = false,
  demoMode = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shops: Tables<"barbershops">[];
  /** Barbearia já escolhida (vem da ficha ou da lista de atenção). */
  initialShopId?: string | null;
  /** Loja recém-criada, ainda sem dono: abre em "Dono" e o primeiro dono entra com 100%. */
  firstOwner?: boolean;
  /** Na demonstração nada vai ao servidor: o envio só mostra o que aconteceria. */
  demoMode?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const emailId = useId();
  const nameId = useId();
  const shopId = useId();
  const profileId = useId();
  const activeShops = shops.filter((shop) => shop.status === "active");
  const [email, setEmail] = useState("");
  const [sendNow, setSendNow] = useState(false);
  const [name, setName] = useState("");
  const [shop, setShop] = useState("");
  const [profile, setProfile] = useState("");
  // A escolha é explícita. Não ligar contas por semelhança de nomes ou de e-mails.
  const cards = useQuery({
    queryKey: ["platform-invite-staff", shop],
    enabled: open && !demoMode && !!shop,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("staff")
        .select("id,display_name,booking_slug")
        .eq("barbershop_id", shop)
        .eq("active", true)
        .is("user_id", null)
        .order("display_name")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const profiles = demoMode ? [] : (cards.data ?? []);
  const selected = profiles.find((row) => row.id === profile);
  const loadingProfiles = !demoMode && !!shop && (cards.isFetching || !cards.isSuccess);
  const missingChoice = (profiles.length > 0 || !!profile) && profile !== "new" && !selected;
  const [role, setRole] = useState<InviteRole>("employee");
  const [share, setShare] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoNote, setDemoNote] = useState<string | null>(null);
  const [result, setResult] = useState<{
    state: ActionState;
    text: string;
    password?: string | null;
  } | null>(null);
  const hasPassword = Boolean(result?.password);
  // Celular: a janela de sempre. A partir de 768 px: janela larga (44rem) com o corpo rolando
  // por dentro e e-mail | nome lado a lado.
  const phone = useDevice() === "celular";
  const guard = useTempPasswordClose(hasPassword, () => onOpenChange(false));

  // Começa na barbearia pedida ou na primeira ATIVA (a suspensa não aparece na lista).
  useEffect(() => {
    if (!open) return;
    const wanted = activeShops.find((item) => item.id === initialShopId);
    setShop(wanted?.id ?? activeShops[0]?.id ?? "");
    setProfile("");
    setSendNow(false);
    if (firstOwner) setRole("owner");
    setError(null);
    setResult(null);
    setDemoNote(null);
    guard.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialShopId, firstOwner]);
  const soleOwner = firstOwner && role === "owner" && shop === initialShopId;

  const roleLabel = (value: InviteRole) =>
    value === "owner"
      ? t("plat.invite.roleOwner")
      : value === "associate"
        ? t("plat.invite.roleAssociate")
        : t("plat.invite.roleEmployee");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // Duplo envio criaria dois convites para o mesmo e-mail.
    if (busy || !shop || loadingProfiles || missingChoice) return;
    setError(null);
    setResult(null);
    if (demoMode) {
      setDemoNote(
        sendNow
          ? t("plat.demo.inviteWould", { email: email.trim(), role: roleLabel(role) })
          : t("eq.mail.deferred"),
      );
      return;
    }
    setBusy(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const token = sessionData.session?.access_token;
      if (!token) throw new Error(t("plat.invite.signInAgain"));

      const { data, error: fnError } = await supabase.functions.invoke<InviteResult>(
        "invite-shop-admin",
        {
          body: {
            ...inviteRecipient(email, sendNow),
            barbershop_id: shop,
            full_name: name.trim() || undefined,
            staff_id: selected?.id,
            role,
            ownership_percent: role === "owner" ? (soleOwner ? 100 : share) : undefined,
          },
        },
      );
      if (fnError) {
        const res = fnError.context;
        if (!(res instanceof Response)) throw fnError;
        const problem = await res.json().catch(() => null);
        const message = String(problem?.error ?? "");
        if (res.status === 401) setError(t("plat.invite.signInAgain"));
        else if (res.status === 403) setError(t("plat.invite.forbidden"));
        else if (/ao menos um dono ativo/.test(message)) setError(t("plat.invite.ownerRequired"));
        else if (/Profissional não encontrado/.test(message))
          setError(t("plat.invite.profileLoad"));
        else setError(friendlyAuthError(message, t("plat.invite.failed")));
        if (problem?.hint === "staff_linked" || /Profissional não encontrado/.test(message)) {
          setProfile("");
          void cards.refetch();
        }
        return;
      }
      if (!data?.ok) throw new Error(data?.error || t("plat.invite.failed"));

      const values = {
        email: data?.email ?? email.trim(),
        shop:
          data?.barbershop?.name ??
          activeShops.find((item) => item.id === shop)?.name ??
          t("plat.brand.shopFallback"),
        role: roleLabel(role),
      };
      const pending = data?.status === "pending";
      setResult({
        state: pending ? "pending" : "saved",
        text: [
          data.created
            ? t(pending ? "plat.invite.addedNewPending" : "plat.invite.addedNew", values)
            : t(pending ? "plat.invite.linkedWaiting" : "plat.invite.linked", values),
          data.email_status === "deferred"
            ? t("eq.mail.deferred")
            : data.email_status === "queued"
              ? t("eq.invite.emailQueued", values)
              : data.email_status === "failed"
                ? t("eq.invite.emailFailed")
                : data.email_status === "skipped_test"
                  ? t("eq.invite.emailTest")
                  : null,
        ]
          .filter(Boolean)
          .join(" "),
        password: data?.created ? data.temporary_password : null,
      });
      setEmail("");
      setSendNow(false);
      setName("");
      setProfile("");
      void cards.refetch();
    } catch (err) {
      setError(friendlyAuthError(err, t("plat.invite.failed")));
    } finally {
      setBusy(false);
    }
  }

  // Peso do novo co-dono nas decisões da sociedade (o convite em si vale na hora).
  const decidesAlone = share > 50;
  const rest = Math.round((100 - share) * 100) / 100;
  const pct = (value: number) => value.toLocaleString(intlLocale, { maximumFractionDigits: 2 });

  const form = (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t("plat.common.shop")} id={shopId}>
        {(props) => (
          <select
            {...props}
            required
            value={shop}
            disabled={busy}
            onChange={(event) => {
              setShop(event.target.value);
              setProfile("");
              setError(null);
              setResult(null);
            }}
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            {activeShops.length === 0 && <option value="">{t("plat.invite.selectShop")}</option>}
            {activeShops.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <ChoiceCards
        legend={t("plat.invite.roleAria")}
        showLegend
        value={role}
        onChange={setRole}
        columns={3}
        options={[
          {
            value: "employee",
            title: t("plat.invite.cardEmployee"),
            description: t("plat.invite.cardEmployeeHint"),
            icon: ROLE_ICON.employee,
          },
          {
            value: "associate",
            title: t("plat.invite.cardAssociate"),
            description: t("plat.invite.cardAssociateHint"),
            icon: ROLE_ICON.associate,
          },
          {
            value: "owner",
            title: t("plat.invite.cardOwner"),
            description: t("plat.invite.cardOwnerHint"),
            icon: ROLE_ICON.owner,
          },
        ]}
      />

      {soleOwner && (
        <Hint icon={User} tone="success">
          {t("plat.invite.firstOwnerHint")}
        </Hint>
      )}
      {role === "owner" && !soleOwner && (
        <div className="space-y-3 rounded-2xl border border-border bg-background p-3">
          <ChoiceChips
            label={t("plat.invite.share")}
            icon={Percent}
            value={share}
            onChange={setShare}
            options={QUICK_SHARES.map((value) => ({ value, label: `${value}%` }))}
            other={{ min: 0.01, max: 99.99, step: 0.01, unit: "%" }}
          />
          <SegmentBar
            summary={t("plat.invite.shareSummary", { share: pct(share), rest: pct(rest) })}
            legend={false}
            total={100}
            segments={[
              {
                key: "new",
                label: t("plat.invite.shareNew", { share: pct(share) }),
                value: share,
                tone: "highlight",
              },
              {
                key: "rest",
                label: t("plat.invite.shareRest", { rest: pct(rest) }),
                value: rest,
                tone: "neutral",
              },
            ]}
          />
          <ul className="flex flex-wrap gap-1.5" aria-hidden>
            <li>
              <StatusBadge
                tone="highlight"
                variant="dot"
                size="sm"
                label={t("plat.invite.shareNew", { share: pct(share) })}
              />
            </li>
            <li>
              <StatusBadge
                tone="neutral"
                variant="dot"
                size="sm"
                label={t("plat.invite.shareRest", { rest: pct(rest) })}
              />
            </li>
          </ul>
          {/* Verde = vale na hora (mais da metade); âmbar de espera = precisa do OK do dono. */}
          <StatusBadge
            tone={decidesAlone ? "success" : "pending"}
            icon={decidesAlone ? User : Users}
            label={decidesAlone ? t("plat.invite.decidesAlone") : t("plat.invite.decidesTogether")}
          />
          <Hint>{t("plat.invite.shareHint")}</Hint>
        </div>
      )}

      {!demoMode && cards.isError && (
        <Notice
          tone="danger"
          title={t("plat.invite.profileLoad")}
          action={{ label: t("visual.retry"), onClick: () => void cards.refetch() }}
        />
      )}
      {!demoMode && cards.isSuccess && (profiles.length > 0 || missingChoice) && (
        <div className="space-y-2">
          <Field label={t("plat.invite.profile")} id={profileId}>
            {(props) => (
              <select
                {...props}
                required
                disabled={busy || loadingProfiles}
                value={selected ? selected.id : profile === "new" ? "new" : ""}
                onChange={(event) => {
                  setProfile(event.target.value);
                  setError(null);
                }}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="" disabled>
                  {t("plat.invite.chooseProfile")}
                </option>
                {profiles.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.display_name}
                    {row.booking_slug ? " · /" + row.booking_slug : ""}
                  </option>
                ))}
                <option value="new">{t("plat.invite.newProfile")}</option>
              </select>
            )}
          </Field>
          {selected && (
            <Hint tone="muted" className="text-sm">
              {t("plat.invite.profileHint")}
            </Hint>
          )}
        </div>
      )}
      <div className="grid gap-4 tablet:grid-cols-2">
        <Field label={t("plat.invite.email")} id={emailId}>
          {(props) => (
            <input
              {...props}
              required
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("plat.invite.emailPlaceholder")}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            />
          )}
        </Field>
        <Field label={t("plat.invite.nameLabel")} optional id={nameId}>
          {(props) => (
            <input
              {...props}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            />
          )}
        </Field>
      </div>

      {!hasPassword && <InviteChoice sendNow={sendNow} onChange={setSendNow} disabled={busy} />}
      {error && <Notice tone="danger" title={error} />}
      {demoNote && (
        <Notice
          tone="info"
          icon={FlaskConical}
          title={t("plat.demo.notSaved")}
          onDismiss={() => setDemoNote(null)}
        >
          {demoNote}
        </Notice>
      )}
      <ActionResult
        state={result?.state}
        text={result?.text}
        onDismiss={hasPassword ? undefined : () => setResult(null)}
        detail={
          result?.password ? (
            <CopyField
              value={result.password}
              label={t("plat.mgr.tempPassword")}
              secret
              mono
              className="mt-2"
            />
          ) : undefined
        }
      />
      {hasPassword ? (
        <TempPasswordClose warned={guard.warned} onClose={guard.closeNow} />
      ) : (
        <button
          type="submit"
          disabled={busy || !shop || loadingProfiles || missingChoice}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
          ) : (
            <UserPlus className="size-4" aria-hidden />
          )}
          {busy ? t("plat.invite.busy") : t("plat.invite.submit")}
        </button>
      )}
    </form>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        // Com a senha temporária na tela, o primeiro fechamento só avisa (ela não volta).
        if (next) onOpenChange(true);
        else guard.request(false);
      }}
    >
      <DialogContent
        size={phone ? "md" : "lg"}
        aria-describedby={undefined}
        className={
          phone
            ? "max-h-[92dvh] max-w-lg overflow-y-auto rounded-3xl border-border bg-card p-5"
            : "bg-card"
        }
      >
        <DialogTitle className="flex min-h-11 items-center gap-2 pr-12 text-lg font-bold">
          <UserPlus className="size-5 text-gold" aria-hidden />
          {t("plat.invite.heading")}
        </DialogTitle>
        {phone ? form : <DialogBody className="pb-1">{form}</DialogBody>}
      </DialogContent>
    </Dialog>
  );
}
