import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Profile } from "./Profile";

const apiRequestMock = vi.fn();
const refreshSessionMock = vi.fn();

vi.mock("../api/client", () => ({
  apiRequest: (...arguments_: unknown[]) =>
    apiRequestMock(...arguments_),
}));

vi.mock("../auth/SessionContext", () => ({
  useSession: () => ({
    refreshSession: refreshSessionMock,
  }),
}));

const profile = {
  id: "user-1",
  email: "user@example.com",
  name: "Utilisateur Demo",
  location: "Paris",
  role: "USER",
  skills: [{ id: "skill-1", name: "React" }],
  preferences: {
    preferredLocations: ["Paris"],
    contractTypes: ["CDI"],
    salaryMin: 40000,
    remotePreference: "HYBRID",
    keywords: ["frontend"],
  },
  createdAt: "2026-07-31",
  updatedAt: "2026-07-31",
};

describe("Profile", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    refreshSessionMock.mockReset();
  });

  it("charge les préférences existantes", async () => {
    apiRequestMock.mockResolvedValue({ data: profile });

    render(<Profile />);

    expect(
      await screen.findByDisplayValue("Utilisateur Demo"),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("React")).toBeInTheDocument();
    expect(screen.getByDisplayValue("40000")).toBeInTheDocument();
  });

  it("valide le salaire avant l’envoi", async () => {
    const user = userEvent.setup();
    apiRequestMock.mockResolvedValue({ data: profile });

    render(<Profile />);

    const salaryInput =
      await screen.findByLabelText(/Salaire minimum annuel/);
    await user.clear(salaryInput);
    await user.type(salaryInput, "-1");
    fireEvent.submit(
      screen
        .getByRole("button", {
          name: "Enregistrer mon profil",
        })
        .closest("form")!,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Le salaire minimum doit être un nombre entier positif.",
    );
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });
});
