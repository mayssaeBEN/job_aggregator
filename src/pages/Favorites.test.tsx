import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Favorites } from "./Favorites";

const apiRequestMock = vi.fn();

vi.mock("../api/client", () => ({
  apiRequest: (...arguments_: unknown[]) =>
    apiRequestMock(...arguments_),
}));

describe("Favorites", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
  });

  it("affiche l’état vide", async () => {
    apiRequestMock.mockResolvedValue({ data: [] });

    render(
      <MemoryRouter>
        <Favorites />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Vous n’avez pas encore de favori."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voir les offres" }),
    ).toHaveAttribute("href", "/offres");
  });

  it("retire une offre de la liste", async () => {
    const user = userEvent.setup();
    apiRequestMock
      .mockResolvedValueOnce({
        data: [
          {
            favoritedAt: "2026-07-31",
            offer: {
              id: "offer-1",
              title: "Développeuse React",
              company: { name: "Entreprise Demo" },
              location: "Paris",
              contractType: "CDI",
              description: "Description",
            },
          },
        ],
      })
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter>
        <Favorites />
      </MemoryRouter>,
    );

    await screen.findByText("Développeuse React");
    await user.click(
      screen.getByRole("button", {
        name: "Retirer des favoris",
      }),
    );

    expect(apiRequestMock).toHaveBeenLastCalledWith(
      "/favorites/offer-1",
      { method: "DELETE" },
    );
    await waitFor(() => {
      expect(
        screen.queryByText("Développeuse React"),
      ).not.toBeInTheDocument();
    });
  });
});
