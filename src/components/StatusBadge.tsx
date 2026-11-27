import type { BillSource, BillStatus } from "@/db/schema";

const STATUS_STYLES: Record<BillStatus, { label: string; className: string }> = {
  draft: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  },
  pending_review: {
    label: "Pending Review",
    className: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  },
  approved: {
    label: "Approved",
    className: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  },
  paid: {
    label: "Paid",
    className: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  },
};

const SOURCE_STYLES: Record<BillSource, { label: string; className: string }> = {
  claude_mcp: {
    label: "Claude MCP",
    className: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  },
  manual: {
    label: "Manual",
    className: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  },
  seed: {
    label: "Sample Seed",
    className: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  },
};

export function BillStatusBadge({ status }: { status: BillStatus }) {
  const cfg = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function BillSourceBadge({ source }: { source: BillSource }) {
  const cfg = SOURCE_STYLES[source];
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
