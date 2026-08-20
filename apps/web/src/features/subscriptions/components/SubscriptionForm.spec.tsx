import type { ReactElement } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createSubscriptionSchema, updateSubscriptionSchema } from "@paytrack/shared-schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { SubscriptionForm } from "./SubscriptionForm";
import type { Subscription } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

function renderForm(ui: ReactElement) {
  return render(ui, { wrapper: withQueryClient() });
}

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
    trialEndDate: null,
    archivedAt: null,
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("SubscriptionForm", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset().mockResolvedValue([]);
    vi.mocked(apiClient.post).mockReset();
  });

  it("does not show the custom-interval field for the default 'monthly' billing cycle", () => {
    renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    expect(screen.queryByLabelText(/interval \(days\)/i)).not.toBeInTheDocument();
  });

  it("reveals the custom-interval-days field once billingCycle is switched to 'custom'", async () => {
    const user = userEvent.setup();
    renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    await user.selectOptions(screen.getByLabelText(/billing cycle/i), "custom");

    expect(screen.getByLabelText(/interval \(days\)/i)).toBeInTheDocument();
  });

  it("blocks submit in create mode when customIntervalDays is left blank for a 'custom' billing cycle", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.selectOptions(screen.getByLabelText(/billing cycle/i), "custom");
    await user.click(screen.getByRole("button", { name: /save/i }));

    // A blank number input coerces to 0 (`z.coerce.number()` on ""), which
    // fails `.positive()` before the schema's `superRefine` custom-interval
    // check would even run — this is the error path actually reachable
    // through the rendered UI.
    await waitFor(() =>
      expect(screen.getByText("The interval must be greater than 0 days")).toBeInTheDocument(),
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
    renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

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

  describe("trial status / trialEndDate", () => {
    // Matches the schema's own `todayUtcIsoDate()` / the component's
    // `toDateInputValue(new Date())` — a trialEndDate must not be before
    // today, and the form's default nextRenewalDate is today, so "today" is
    // the one value that satisfies both refinements at once.
    const todayIso = new Date().toISOString().slice(0, 10);

    it("does not show the trialEndDate field for the default 'active' status", () => {
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      expect(screen.queryByLabelText(/trial ends/i)).not.toBeInTheDocument();
    });

    it("reveals the trialEndDate field once status is switched to 'trial'", async () => {
      const user = userEvent.setup();
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      await user.selectOptions(screen.getByLabelText(/status/i), "trial");

      expect(screen.getByLabelText(/trial ends/i)).toBeInTheDocument();
    });

    it("submits trialEndDate when status is 'trial' and it's filled in", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

      await user.type(screen.getByLabelText(/^name$/i), "Gym");
      await user.type(screen.getByLabelText(/price/i), "20");
      await user.selectOptions(screen.getByLabelText(/status/i), "trial");
      await user.type(screen.getByLabelText(/trial ends/i), todayIso);
      await user.click(screen.getByRole("button", { name: /save/i }));

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
        status: "trial",
        trialEndDate: todayIso,
      });
    });

    it("clears trialEndDate when status is switched away from 'trial' back to 'active'", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

      await user.type(screen.getByLabelText(/^name$/i), "Gym");
      await user.type(screen.getByLabelText(/price/i), "20");
      await user.selectOptions(screen.getByLabelText(/status/i), "trial");
      await user.type(screen.getByLabelText(/trial ends/i), todayIso);

      await user.selectOptions(screen.getByLabelText(/status/i), "active");

      expect(screen.queryByLabelText(/trial ends/i)).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /save/i }));

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ status: "active" });
      expect(onSubmit.mock.calls[0]?.[0]?.trialEndDate).toBeFalsy();
    });

    it("blocks submit when status is 'trial' and trialEndDate is left blank", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

      await user.type(screen.getByLabelText(/^name$/i), "Gym");
      await user.type(screen.getByLabelText(/price/i), "20");
      await user.selectOptions(screen.getByLabelText(/status/i), "trial");
      await user.click(screen.getByRole("button", { name: /save/i }));

      // A blank date input submits `trialEndDate: ""`, which is neither
      // `undefined` nor `null` — so `z.iso.date()`'s own format check fails
      // ("Invalid ISO date") before the schema's `superRefine` "trialEndDate
      // is required when status is 'trial'" check would even run. This is
      // the error path actually reachable through the rendered UI (mirrors
      // the analogous `customIntervalDays` blank-input test above).
      await waitFor(() =>
        expect(screen.getByText(/invalid iso date/i)).toBeInTheDocument(),
      );
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("rejects status 'trial' with no trialEndDate at the schema level (the superRefine this form relies on)", () => {
      const result = createSubscriptionSchema.safeParse({
        name: "Gym",
        price: 20,
        currency: "USD",
        billingCycle: "monthly",
        category: "fitness",
        nextRenewalDate: "2026-09-15",
        status: "trial",
        // trialEndDate omitted entirely (not reachable via the rendered form
        // once the field is registered as "", but this is the actual rule
        // the form's `resolver` enforces).
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(
          result.error.issues.some(
            (issue) =>
              issue.path.includes("trialEndDate") &&
              issue.message.includes("required when status is 'trial'"),
          ),
        ).toBe(true);
      }
    });
  });

  it("fills name and category when a popular-service tile is clicked", async () => {
    const user = userEvent.setup();
    renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /netflix/i }));

    expect(screen.getByLabelText(/^name$/i)).toHaveValue("Netflix");
    expect(screen.getByLabelText(/category/i)).toHaveValue("entertainment");
  });

  it("only shows the first 12 popular services until 'Show more' is clicked", async () => {
    const user = userEvent.setup();
    renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

    expect(screen.queryByRole("button", { name: /duolingo/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /show more/i }));

    expect(screen.getByRole("button", { name: /duolingo/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /show less/i }));

    expect(screen.queryByRole("button", { name: /duolingo/i })).not.toBeInTheDocument();
  });

  describe("name autocomplete", () => {
    it("shows backend suggestions after the debounce settles and fills name+category when one is picked", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.get).mockResolvedValue([
        { id: "known-1", name: "Nettest Plus", domain: "nettest.com", category: "software" },
      ]);
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      await user.type(screen.getByLabelText(/^name$/i), "Nettest");

      const suggestion = await screen.findByRole(
        "button",
        { name: /nettest plus/i },
        { timeout: 2000 },
      );
      await user.click(suggestion);

      expect(screen.getByLabelText(/^name$/i)).toHaveValue("Nettest Plus");
      expect(screen.getByLabelText(/category/i)).toHaveValue("software");
    });

    it("offers to add the typed name as a new service when nothing matches, and creates it", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.get).mockResolvedValue([]);
      vi.mocked(apiClient.post).mockResolvedValue({
        id: "known-2",
        name: "Totally New Service",
        domain: null,
        category: "other",
      });
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      await user.type(screen.getByLabelText(/^name$/i), "Totally New Service");

      const addButton = await screen.findByRole(
        "button",
        { name: /add as new service/i },
        { timeout: 2000 },
      );
      await user.click(addButton);

      expect(apiClient.post).toHaveBeenCalledWith("/api/known-services", {
        name: "Totally New Service",
        category: "other",
      });
    });
  });

  it("does not show the popular-services quick-pick in edit mode", () => {
    renderForm(
      <SubscriptionForm mode="edit" defaultValues={makeSubscription()} onSubmit={vi.fn()} />,
    );

    expect(screen.queryByText(/popular services/i)).not.toBeInTheDocument();
  });

  it("renders category as a select (not a free-text input) and submits the chosen value", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    const categoryField = screen.getByLabelText(/category/i);
    expect(categoryField.tagName).toBe("SELECT");

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.selectOptions(categoryField, "fitness");
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ category: "fitness" });
  });

  it("blocks submit in create mode when the required name field is empty (createSubscriptionSchema)", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/price/i), "20");
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(screen.getByText(/name is required/i)).toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("still rejects an empty (but present) name field in edit mode, since partial() only exempts fully-omitted keys, not empty strings", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderForm(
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

  describe("nextRenewalDate visibility by status", () => {
    it("shows the nextRenewalDate field for the default 'active' status", () => {
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      expect(screen.getByLabelText(/next renewal/i)).toBeInTheDocument();
    });

    it("hides the nextRenewalDate field once status is switched to 'paused'", async () => {
      const user = userEvent.setup();
      renderForm(<SubscriptionForm mode="create" onSubmit={vi.fn()} />);

      await user.selectOptions(screen.getByLabelText(/status/i), "paused");

      expect(screen.queryByLabelText(/next renewal/i)).not.toBeInTheDocument();
    });

    it("clears nextRenewalDate when status is switched away from 'active' to 'paused'", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      renderForm(<SubscriptionForm mode="create" onSubmit={onSubmit} />);

      await user.type(screen.getByLabelText(/^name$/i), "Gym");
      await user.type(screen.getByLabelText(/price/i), "20");
      await user.selectOptions(screen.getByLabelText(/status/i), "paused");
      await user.click(screen.getByRole("button", { name: /save/i }));

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ status: "paused" });
      expect(onSubmit.mock.calls[0]?.[0]?.nextRenewalDate).toBeFalsy();
    });

    it("reveals an empty nextRenewalDate field when editing a paused subscription back to 'active', requiring a new date", async () => {
      const user = userEvent.setup();
      renderForm(
        <SubscriptionForm
          mode="edit"
          defaultValues={makeSubscription({ status: "paused", nextRenewalDate: null })}
          onSubmit={vi.fn()}
        />,
      );

      expect(screen.queryByLabelText(/next renewal/i)).not.toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText(/status/i), "active");

      expect(screen.getByLabelText(/next renewal/i)).toHaveValue("");
    });
  });
});
