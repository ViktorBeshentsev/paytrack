import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/lib/i18n";
import { renderWithRouter } from "@/test/render-with-router";
import { RegisterPage } from "./RegisterPage";

const mockSignUpEmail = vi.fn();
vi.mock("@/lib/auth-client", () => ({
  signUp: {
    email: (...args: unknown[]) => mockSignUpEmail(...args),
  },
}));

describe("RegisterPage", () => {
  beforeEach(() => {
    mockSignUpEmail.mockReset();
  });

  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders the registration form", () => {
    renderWithRouter(<RegisterPage />);

    expect(screen.getByText("Create your account")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Name")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  });

  it("shows a known registration error translated for the active language", async () => {
    mockSignUpEmail.mockResolvedValue({ error: { message: "User already exists" } });
    const user = userEvent.setup();

    renderWithRouter(<RegisterPage />);
    await user.type(screen.getByPlaceholderText("Name"), "Jane Doe");
    await user.type(screen.getByPlaceholderText("Email"), "jane@example.com");
    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(screen.getByText("An account with this email already exists.")).toBeInTheDocument(),
    );
  });

  it("falls back to the generic registration error when no message is returned", async () => {
    mockSignUpEmail.mockResolvedValue({ error: {} });
    const user = userEvent.setup();

    renderWithRouter(<RegisterPage />);
    await user.type(screen.getByPlaceholderText("Name"), "Jane Doe");
    await user.type(screen.getByPlaceholderText("Email"), "jane@example.com");
    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(screen.getByText("Failed to register.")).toBeInTheDocument());
  });

  it("renders translated text once the active language changes", async () => {
    await i18n.changeLanguage("uk");

    renderWithRouter(<RegisterPage />);

    expect(screen.getByText("Створіть акаунт")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Створити акаунт" })).toBeInTheDocument();
  });
});
