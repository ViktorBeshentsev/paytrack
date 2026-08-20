import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/lib/i18n";
import { renderWithRouter } from "@/test/render-with-router";
import { LoginPage } from "./LoginPage";

const mockSignInEmail = vi.fn();
const mockSignInSocial = vi.fn();
vi.mock("@/lib/auth-client", () => ({
  signIn: {
    email: (...args: unknown[]) => mockSignInEmail(...args),
    social: (...args: unknown[]) => mockSignInSocial(...args),
  },
}));

describe("LoginPage", () => {
  beforeEach(() => {
    mockSignInEmail.mockReset();
    mockSignInSocial.mockReset();
  });

  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders the sign-in form", () => {
    renderWithRouter(<LoginPage />);

    expect(screen.getByText("Log in to Paytrack")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
  });

  it("shows a known sign-in error translated for the active language", async () => {
    mockSignInEmail.mockResolvedValue({ error: { message: "Invalid email or password" } });
    const user = userEvent.setup();

    renderWithRouter(<LoginPage />);
    await user.type(screen.getByPlaceholderText("Email"), "jane@example.com");
    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(screen.getByText("Invalid email or password.")).toBeInTheDocument(),
    );
  });

  it("falls back to the generic sign-in error when no message is returned", async () => {
    mockSignInEmail.mockResolvedValue({ error: {} });
    const user = userEvent.setup();

    renderWithRouter(<LoginPage />);
    await user.type(screen.getByPlaceholderText("Email"), "jane@example.com");
    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(screen.getByText("Failed to sign in.")).toBeInTheDocument());
  });

  it("renders translated text once the active language changes", async () => {
    await i18n.changeLanguage("ru");

    renderWithRouter(<LoginPage />);

    expect(screen.getByText("Вход в Paytrack")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Войти" })).toBeInTheDocument();
  });
});
