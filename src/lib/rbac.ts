import type { ActorRole, ActorType, BillStatus } from "@/db/schema";

export interface ActorContext {
  actorType: ActorType;
  actorRole: ActorRole;
  actorLabel: string;
}

export class PermissionDeniedError extends Error {
  readonly statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "PermissionDeniedError";
  }
}

export class InvalidTransitionError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = "InvalidTransitionError";
  }
}

const ALLOWED_HUMAN_TRANSITIONS: Record<BillStatus, readonly BillStatus[]> = {
  draft: ["pending_review", "approved", "rejected"],
  pending_review: ["approved", "rejected", "draft"],
  approved: ["paid", "pending_review", "rejected"],
  rejected: ["pending_review", "draft"],
  paid: [],
};

const MCP_ALLOWED_UPDATE_FIELDS = new Set([
  "expenseCategory",
  "dueDate",
  "placeOfSupply",
  "transactionContext",
  "vendorAddress",
  "vendorState",
  "reviewerNotes",
]);

/**
 * Validate what fields an actor may mutate on an existing bill update.
 */
export function assertCanUpdateFields(
  actor: ActorContext,
  currentStatus: BillStatus,
  fieldsBeingUpdated: readonly string[],
): void {
  if (fieldsBeingUpdated.length === 0) {
    return;
  }

  if (actor.actorRole === "claude_mcp" || actor.actorType === "claude_mcp") {
    const forbidden = fieldsBeingUpdated.filter(
      (field) => !MCP_ALLOWED_UPDATE_FIELDS.has(field),
    );
    if (forbidden.length > 0) {
      throw new PermissionDeniedError(
        `Claude MCP cannot modify restricted fields (${forbidden.join(", ")}). Only non-financial metadata and reviewerNotes are permitted via MCP; financial edits, approvals, rejections, and payment references require a human reviewer.`,
      );
    }
    if (currentStatus === "paid") {
      throw new PermissionDeniedError(
        "Paid bills are locked and cannot be modified via Claude MCP.",
      );
    }
    return;
  }

  // Human roles (`reviewer` and `finance_admin`)
  const touchesPaymentFields =
    fieldsBeingUpdated.includes("paymentMethod") ||
    fieldsBeingUpdated.includes("paymentReference") ||
    fieldsBeingUpdated.includes("paidAt");

  if (touchesPaymentFields && actor.actorRole !== "finance_admin") {
    throw new PermissionDeniedError(
      "Only an authorised finance_admin can enter or modify payment method or UTR/payment references.",
    );
  }

  if (currentStatus === "paid") {
    const paidAllowed = new Set(["reviewerNotes", "paymentReference", "paymentMethod"]);
    const disallowedAfterPaid = fieldsBeingUpdated.filter((f) => !paidAllowed.has(f));
    if (disallowedAfterPaid.length > 0) {
      throw new InvalidTransitionError(
        `Paid bills cannot mutate accounting fields (${disallowedAfterPaid.join(", ")}). Only reviewerNotes or payment reference corrections by finance_admin are permitted.`,
      );
    }
  }
}

/**
 * Enforce role-based permissions when creating a bill.
 */
export function resolveInitialCreateStatus(
  actor: ActorContext,
  requestedStatus?: BillStatus,
): BillStatus {
  const desired = requestedStatus ?? "pending_review";
  if (actor.actorRole === "claude_mcp" || actor.actorType === "claude_mcp") {
    if (desired === "approved" || desired === "rejected" || desired === "paid") {
      throw new PermissionDeniedError(
        `Claude MCP cannot create a bill directly in "${desired}" status. Bills created via MCP must start in "draft" or "pending_review" for human review.`,
      );
    }
    return desired;
  }

  if (desired === "paid" || desired === "approved" || desired === "rejected") {
    throw new PermissionDeniedError(
      "New bills must be created as draft or pending_review before explicit workflow transition.",
    );
  }
  return desired;
}

/**
 * Enforce human-only status transition permissions and valid state transitions.
 */
export function assertCanTransitionStatus(
  actor: ActorContext,
  currentStatus: BillStatus,
  nextStatus: BillStatus,
  paymentReference?: string | null,
): void {
  if (actor.actorRole === "claude_mcp" || actor.actorType === "claude_mcp") {
    throw new PermissionDeniedError(
      `Claude MCP is not permitted to transition bill status ("${currentStatus}" -> "${nextStatus}"). Approval, rejection, and payout confirmation require an authorised human.`,
    );
  }

  if (currentStatus === nextStatus) {
    return;
  }

  const allowedTargets = ALLOWED_HUMAN_TRANSITIONS[currentStatus];
  if (!allowedTargets.includes(nextStatus)) {
    throw new InvalidTransitionError(
      `Invalid bill status transition from "${currentStatus}" to "${nextStatus}".`,
    );
  }

  if (nextStatus === "paid") {
    if (actor.actorRole !== "finance_admin") {
      throw new PermissionDeniedError(
        "Only an authorised finance_admin can mark a bill as paid and record payment references.",
      );
    }
    if (!paymentReference || !paymentReference.trim()) {
      throw new InvalidTransitionError(
        "Marking a bill as paid requires a non-empty UTR / payment reference.",
      );
    }
  }

  if (
    (nextStatus === "approved" || nextStatus === "rejected") &&
    actor.actorRole !== "reviewer" &&
    actor.actorRole !== "finance_admin"
  ) {
    throw new PermissionDeniedError(
      "Only an authorised human reviewer or finance_admin can approve or reject bills.",
    );
  }
}

export function assertCanDeleteBill(actor: ActorContext): void {
  if (actor.actorRole !== "finance_admin") {
    throw new PermissionDeniedError(
      "Only an authorised finance_admin can delete a bill record.",
    );
  }
}
