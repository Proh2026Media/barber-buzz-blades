import { useRef, useState } from "react";
import { Clock3, Loader2, Mail, RefreshCw, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/features/demo/context";
import type { TeamMember } from "./team-model";

export function InviteChoice({
  sendNow,
  onChange,
  disabled,
}: {
  sendNow: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const Icon = sendNow ? Mail : Clock3;
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-muted/60 p-3">
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{t("eq.mail.now")}</span>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
          {t(sendNow ? "eq.invite.hint" : "eq.mail.later")}
        </span>
      </span>
      <Switch
        checked={sendNow}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-label={t("eq.mail.now")}
      />
    </label>
  );
}

type Delivery = {
  email_status: "none" | "queued" | "sent" | "failed" | "uncertain" | "skipped_test" | "changed";
  last_id?: string | null;
  at?: string | null;
};

export function TeamInviteEmail({ shopId, member }: { shopId: string; member: TeamMember }) {
  const { t, intlLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"eq.mail.updating" | "eq.mail.error" | null>(null);
  const pending = useRef(false);
  const demo = useDemo();
  if (demo || !member.active || !member.email) return null;
  const state = delivery?.email_status;
  const canSend = delivery && "last_id" in delivery && state !== "queued" && !error;
  async function request(send = false) {
    if (pending.current || (send && !canSend)) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke<Delivery>("invite-shop-admin", {
        body: {
          action: send ? "send_invite" : "invite_status",
          barbershop_id: shopId,
          member_id: member.id,
          expected_email: member.email,
          ...(send ? { last_id: delivery?.last_id } : {}),
        },
      });
      if (error?.context instanceof Response && error.context.status === 400) {
        const problem = await error.context.json().catch(() => null);
        if (problem?.error === "email and barbershop_id are required") {
          setDelivery(null);
          setError("eq.mail.updating");
          return;
        }
      }
      if (error || !data?.email_status || (!send && !("last_id" in data))) throw new Error();
      setDelivery(data);
    } catch {
      setError("eq.mail.error");
      setDelivery(null);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="action-button min-h-11 justify-center px-3 text-sm"
        onClick={() => {
          setOpen(true);
          setDelivery(null);
          void request();
        }}
      >
        <Mail className="size-4" aria-hidden />
        {t("eq.mail.open")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-3xl border-border bg-card p-5">
          <DialogTitle className="flex items-center gap-2 pr-8">
            <Mail className="size-5" aria-hidden />
            {t("eq.mail.open")}
          </DialogTitle>
          <DialogDescription className="break-words">
            <strong>{member.display_name}</strong>
            <br />
            {member.email}
          </DialogDescription>
          <div className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm" role="status">
            {busy ? (
              <Loader2 className="size-5 animate-spin" aria-label={t("eq.mail.busy")} />
            ) : error ? (
              t(error)
            ) : state === "skipped_test" ? (
              t("eq.invite.emailTest")
            ) : state ? (
              t(`eq.mail.${state}` as const)
            ) : null}
            {!busy && delivery?.at && (
              <time className="block text-xs text-muted-foreground" dateTime={delivery.at}>
                {new Date(delivery.at).toLocaleString(intlLocale, {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </time>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="action-button min-h-11 justify-center"
              onClick={() => setOpen(false)}
            >
              {t("eq.mail.close")}
            </button>
            {canSend ? (
              <button
                type="button"
                className="action-button action-confirm min-h-11 justify-center"
                disabled={busy}
                onClick={() => void request(true)}
              >
                <Send className="size-4" aria-hidden />
                {t(state === "none" ? "eq.invite.send" : "eq.mail.resend")}
              </button>
            ) : (
              <button
                type="button"
                className="action-button min-h-11 justify-center"
                disabled={busy}
                onClick={() => void request()}
              >
                <RefreshCw className="size-4" aria-hidden />
                {t("eq.mail.refresh")}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
