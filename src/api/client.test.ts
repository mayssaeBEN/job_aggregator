import { afterEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "./client";

describe("apiRequest", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("envoie les cookies de session et retourne les données", async () => {
    const fetchMock = vi.spyOn(window, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: { id: "offer-1" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const response = await apiRequest<{ data: { id: string } }>(
      "/offers/offer-1",
    );

    expect(response.data.id).toBe("offer-1");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/offers/offer-1"),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("affiche le message renvoyé par l’API en cas d’erreur", async () => {
    vi.spyOn(window, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { message: "Email ou mot de passe incorrect." },
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(
      apiRequest("/auth/login", { method: "POST" }),
    ).rejects.toThrow("Email ou mot de passe incorrect.");
  });
});
