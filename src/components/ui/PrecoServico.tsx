import { Banknote } from "lucide-react";
import { Tag } from "@/components/visual/StatusBadge";
import { cn } from "@/lib/utils";

export function PrecoServico({ valor, className }: { valor: string; className?: string }) {
  return (
    <Tag icon={Banknote} className={cn("whitespace-nowrap tabular-nums", className)}>
      {valor}
    </Tag>
  );
}
