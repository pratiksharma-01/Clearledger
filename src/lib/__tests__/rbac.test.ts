import { describe, expect, it } from "vitest";
import {
  assertCanDeleteBill,
  assertCanTransitionStatus,
  assertCanUpdateFields,
  InvalidTransitionError,
  PermissionDeniedError,
  resolveInitialCreateStatus,
  type ActorContext,
} from "@/lib/rbac";

const mcpActor: ActorContext = {
  actorType: "claude_mcp",
  actorRole: "claude_mcp",
  actorLabel: "Claude MCP Connector",
};

const reviewerActor: ActorContext = {
  actorType: "human",
  actorRole: "reviewer",
  actorLabel: "Priya Nair (AP Reviewer)",
};

const adminActor: ActorContext = {
  actorType: "human",
  actorRole: "finance_admin",
  actorLabel: "Aarav Mehta (Finance Admin)",
};

describe("RBAC & workflow state transitions", () => {
  it("prevents Claude MCP from approving, rejecting, paying, or editing financial amounts", () => {
    expect(resolveInitialCreateStatus(mcpActor)).toBe("pending_review");
    expect(() => resolveInitialCreateStatus(mcpActor, "approved")).toThrow(
      PermissionDeniedError,
    );

    expect(() =>
      assertCanUpdateFields(mcpActor, "pending_review", [
        "expenseCategory",
        "reviewerNotes",
        "dueDate",
      ]),
    ).not.toThrow();

    expect(() =>
      assertCanUpdateFields(mcpActor, "pending_review", ["totalAmount"]),
    ).toThrow(PermissionDeniedError);

    expect(() =>
      assertCanUpdateFields(mcpActor, "approved", ["paymentReference"]),
    ).toThrow(PermissionDeniedError);

    expect(() =>
      assertCanTransitionStatus(mcpActor, "pending_review", "approved"),
    ).toThrow(PermissionDeniedError);
  });

  it("allows human reviewer to approve/reject, but blocks mark_paid or UTR entry", () => {
    expect(() =>
      assertCanTransitionStatus(reviewerActor, "pending_review", "approved"),
    ).not.toThrow();

    expect(() =>
      assertCanTransitionStatus(reviewerActor, "pending_review", "rejected"),
    ).not.toThrow();

    expect(() =>
      assertCanTransitionStatus(reviewerActor, "approved", "paid", "UTR123456"),
    ).toThrow(PermissionDeniedError);

    expect(() =>
      assertCanUpdateFields(reviewerActor, "approved", ["paymentReference"]),
    ).toThrow(PermissionDeniedError);

    expect(() => assertCanDeleteBill(reviewerActor)).toThrow(PermissionDeniedError);
  });

  it("allows finance_admin to mark approved bills paid with UTR and enforces state machine", () => {
    expect(() =>
      assertCanTransitionStatus(adminActor, "pending_review", "paid", "HDFCN12345"),
    ).toThrow(InvalidTransitionError);

    expect(() =>
      assertCanTransitionStatus(adminActor, "approved", "paid", ""),
    ).toThrow(InvalidTransitionError);

    expect(() =>
      assertCanTransitionStatus(adminActor, "approved", "paid", "HDFCN26331904812"),
    ).not.toThrow();

    expect(() =>
      assertCanUpdateFields(adminActor, "paid", ["taxableAmount"]),
    ).toThrow(InvalidTransitionError);

    expect(() => assertCanDeleteBill(adminActor)).not.toThrow();
  });
});
