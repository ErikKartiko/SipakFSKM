import { cn } from "@/lib/utils";
import { REQUEST_STATUS_LABELS, STATUS_COLORS, type RequestStatus } from "@/lib/constants";

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? "bg-slate-100 text-slate-700 border-slate-300";
  const label =
    (REQUEST_STATUS_LABELS as Record<string, string>)[status] ??
    status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return <Badge className={color}>{label}</Badge>;
}
