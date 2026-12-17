import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, USER } from "../test/utils";
import LoginPage from "./LoginPage";
import RegisterPage, { validateRegistration } from "./RegisterPage";

vi.mock("../lib/api", async (orig) => ({
  ...(await orig<typeof import("../lib/api")>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));
import { api } from "../lib/api";
const mocked = vi.mocked(api);

const axiosError = (status: number, data: object) => Object.assign(new Error(String(status)), { isAxiosError: true, response: { status, data } });

beforeEach(() => {
  vi.resetAllMocks();
  mocked.get.mockRejectedValue(axiosError(401, { message: "Authentication required" })); // anonymous
});

describe("LoginPage", () => {
  it("validates before calling the API", async () => {
    renderApp(<LoginPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(mocked.post).not.toHaveBeenCalled();
  });

  it("submits credentials", async () => {
    mocked.post.mockResolvedValue({ data: { data: { user: USER } } });
    renderApp(<LoginPage />);
    await userEvent.type(await screen.findByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mocked.post).toHaveBeenCalledWith("/auth/login", { email: "ada@example.com", password: "Passw0rd!x" }));
  });

  it("shows the server's error message", async () => {
    mocked.post.mockRejectedValue(axiosError(401, { message: "Invalid email or password" }));
    renderApp(<LoginPage />);
    await userEvent.type(await screen.findByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });
});

describe("RegisterPage", () => {
  it("validates fields client-side", () => {
    expect(validateRegistration({ name: "A", email: "nope", password: "short" })).toMatchObject({
      name: expect.any(String), email: expect.any(String), password: expect.any(String),
    });
    expect(validateRegistration({ name: "Ada", email: "ada@example.com", password: "onlyletters" }).password).toMatch(/letter and one number/);
    expect(validateRegistration({ name: "Ada", email: "ada@example.com", password: "Passw0rd!x" })).toEqual({});
  });

  it("registers a new user", async () => {
    mocked.post.mockResolvedValue({ data: { data: { user: USER } } });
    renderApp(<RegisterPage />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText("Work email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(mocked.post).toHaveBeenCalledWith("/auth/register", { name: "Ada Lovelace", email: "ada@example.com", password: "Passw0rd!x" }));
  });

  it("explains a duplicate email next to the field", async () => {
    mocked.post.mockRejectedValue(axiosError(409, { message: "An account with this email already exists", code: "CONFLICT" }));
    renderApp(<RegisterPage />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText("Work email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("An account with this email already exists")).toBeInTheDocument();
  });
});
