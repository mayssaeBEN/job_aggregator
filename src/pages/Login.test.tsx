import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Login } from "./Login";

const apiRequestMock = vi.fn();
const setUserMock = vi.fn();

vi.mock("../api/client", () => ({
  apiRequest: (...arguments_: unknown[]) =>
    apiRequestMock(...arguments_),
}));

vi.mock("../auth/SessionContext", () => ({
  useSession: () => ({ setUser: setUserMock }),
}));

describe("Login", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    setUserMock.mockReset();
  });

  it("envoie les identifiants puis enregistre l’utilisateur", async () => {
    const user = userEvent.setup();
    const connectedUser = {
      id: "user-1",
      email: "user@example.com",
      name: "Utilisateur Demo",
      location: null,
      role: "USER",
      createdAt: "2026-07-31",
      updatedAt: "2026-07-31",
    };
    apiRequestMock.mockResolvedValue({
      data: { user: connectedUser },
    });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText("Email"),
      " user@example.com ",
    );
    await user.type(
      screen.getByLabelText("Mot de passe"),
      "password-demo",
    );
    await user.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(apiRequestMock).toHaveBeenCalledWith(
      "/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "user@example.com",
          password: "password-demo",
        }),
      }),
    );
    expect(setUserMock).toHaveBeenCalledWith(connectedUser);
  });

  it("rend l’erreur de connexion accessible", async () => {
    const user = userEvent.setup();
    apiRequestMock.mockRejectedValue(
      new Error("Email ou mot de passe incorrect."),
    );

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText("Email"),
      "user@example.com",
    );
    await user.type(
      screen.getByLabelText("Mot de passe"),
      "incorrect",
    );
    await user.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email ou mot de passe incorrect.",
    );
  });
});
