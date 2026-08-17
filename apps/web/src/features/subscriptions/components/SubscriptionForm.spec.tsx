import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createSubscriptionSchema, updateSubscriptionSchema } from "@paytrack/shared-schemas";
import { describe, expect, it, vi } from "vitest";
import { SubscriptionForm } from "./SubscriptionForm";
import type { Subscription } from "../types";

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: "sub-1",
    userId: "user-1",
    name: "Netflix",
    price: "15.99",
    currency: "USD",
    billingCycle: "monthly",
    customIntervalDays: null,
    category: "entertainment",
    nextRenewalDate: "2026-09-01",
    status: "active",
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("SubscriptionForm", () => {
  it("does not show the custom-interval field for the default 'monthly' billing cycle", () => {
    render(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    expect(screen.queryByLabelText(/interval \(days\)/i)).not.toBeInTheDocument();
  });

  it("reveals the custom-interval-days field once billingCycle is switched to 'custom'", async () => {
    const user = userEvent.setup();
    render(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    await user.selectOptions(screen.getByLabelText(/billing cycle/i), "custom");

    expect(screen.getByLabelText(/interval \(days\)/i)).toBeInTheDocument();
  });

  it("blocks submit in create mode when customIntervalDays is left blank for a 'custom' billing cycle", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.selectOptions(screen.getByLabelText(/billing cycle/i), "custom");
    await user.click(screen.getByRole("button", { name: /save/i }));

    // A blank number input coerces to 0 (`z.coerce.number()` on ""), which
    // fails `.positive()` before the schema's `superRefine` custom-interval
    // check would even run — this is the error path actually reachable
    // through the rendered UI.
    await waitFor(() =>
      expect(screen.getByText(/expected number to be.*0/i)).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a 'custom' billing cycle with no customIntervalDays at the schema level (the superRefine this form relies on)", () => {
    const result = createSubscriptionSchema.safeParse({
      name: "Gym",
      price: 20,
      currency: "USD",
      billingCycle: "custom",
      category: "fitness",
      nextRenewalDate: "2026-09-15",
      status: "active",
      // customIntervalDays omitted entirely (not reachable via the rendered
      // form once the field is registered, but this is the actual rule the
      // form's `resolver` enforces).
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes("customIntervalDays"))).toBe(
        true,
      );
    }
  });

  it("submits successfully in create mode once customIntervalDays is filled in for a 'custom' billing cycle", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.selectOptions(screen.getByLabelText(/billing cycle/i), "custom");
    await user.type(screen.getByLabelText(/interval \(days\)/i), "10");
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      name: "Gym",
      billingCycle: "custom",
      customIntervalDays: 10,
    });
  });

  it("blocks submit in create mode when the required name field is empty (createSubscriptionSchema)", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/price/i), "20");
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(screen.getByText(/name is required/i)).toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("still rejects an empty (but present) name field in edit mode, since partial() only exempts fully-omitted keys, not empty strings", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <SubscriptionForm mode="edit" defaultValues={makeSubscription()} onSubmit={onSubmit} />,
    );

    await user.clear(screen.getByLabelText(/^name$/i));
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(screen.getByText(/name is required/i)).toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  // The rendered form always submits the full shape (see the component's own
  // "no meaningful only-some-fields-present case" comment), so the
  // create-vs-edit schema swap it wires up (`mode === "create" ?
  // createSubscriptionSchema : updateSubscriptionSchema`) is only observable
  // by exercising the two schemas directly with a key fully omitted (as
  // opposed to present-but-empty, covered above).
  describe("create-vs-edit schema selection (createSubscriptionSchema vs. updateSubscriptionSchema)", () => {
    const validPayloadMinusName = {
      price: 9.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      nextRenewalDate: "2026-09-15",
      status: "active",
    };

    it("createSubscriptionSchema requires name (rejects when the key is omitted)", () => {
      const result = createSubscriptionSchema.safeParse(validPayloadMinusName);

      expect(result.success).toBe(false);
    });

    it("updateSubscriptionSchema treats name as optional (accepts when the key is omitted)", () => {
      const result = updateSubscriptionSchema.safeParse(validPayloadMinusName);

      expect(result.success).toBe(true);
    });
  });
});
