import {
  BarChart3,
  CalendarOff,
  Clock3,
  EyeOff,
  KeyRound,
  Landmark,
  Scissors,
  TrendingUp,
  Users,
  Wallet,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import type { MessageKey } from "@/lib/i18n";

/** Texto curto e ícone de cada permissão; o texto do banco fica como alternativa. */
export const PERMISSION: Record<string, { label: MessageKey; hint: MessageKey; icon: LucideIcon }> =
  {
    view_agenda_all: {
      label: "eq.perm.view_agenda_all",
      hint: "eq.perm.view_agenda_allHint",
      icon: CalendarDays,
    },
    view_money: { label: "eq.perm.view_money", hint: "eq.perm.view_moneyHint", icon: Wallet },
    view_financial_all: {
      label: "eq.perm.view_financial_all",
      hint: "eq.perm.view_financial_allHint",
      icon: Landmark,
    },
    view_reports_global: {
      label: "eq.perm.view_reports_global",
      hint: "eq.perm.view_reports_globalHint",
      icon: BarChart3,
    },
    view_reports_anonymized: {
      label: "eq.perm.view_reports_anonymized",
      hint: "eq.perm.view_reports_anonymizedHint",
      icon: EyeOff,
    },
    view_own_score: {
      label: "eq.perm.view_own_score",
      hint: "eq.perm.view_own_scoreHint",
      icon: TrendingUp,
    },
    manage_services: {
      label: "eq.perm.services",
      hint: "eq.perm.servicesHint",
      icon: Scissors,
    },
    manage_own_services: {
      label: "eq.perm.services",
      hint: "eq.perm.servicesHint",
      icon: Scissors,
    },
    manage_own_blocks: {
      label: "eq.perm.manage_own_blocks",
      hint: "eq.perm.manage_own_blocksHint",
      icon: CalendarOff,
    },
    manage_operations: {
      label: "eq.perm.manage_operations",
      hint: "eq.perm.manage_operationsHint",
      icon: Clock3,
    },
    manage_team: { label: "eq.perm.manage_team", hint: "eq.perm.manage_teamHint", icon: Users },
    manage_permissions: {
      label: "eq.perm.manage_permissions",
      hint: "eq.perm.manage_permissionsHint",
      icon: KeyRound,
    },
  };
