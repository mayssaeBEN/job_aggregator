import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiRequest } from "../api/client";
import { PageHeader } from "../components/PageHeader";

type Favorite = {
  favoritedAt: string;
  offer: {
    id: string;
    title: string;
    company: {
      name: string;
    };
    location: string;
    contractType: string;
    description: string;
  };
};

type FavoritesResponse = {
  data: Favorite[];
};

export function Favorites() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingId, setRemovingId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadFavorites() {
      try {
        const response =
          await apiRequest<FavoritesResponse>("/favorites");

        setFavorites(response.data);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Impossible de charger vos favoris.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    void loadFavorites();
  }, []);

  async function removeFavorite(offerId: string) {
    setRemovingId(offerId);
    setErrorMessage("");

    try {
      await apiRequest(`/favorites/${offerId}`, {
        method: "DELETE",
      });

      setFavorites((currentFavorites) =>
        currentFavorites.filter(
          (favorite) => favorite.offer.id !== offerId,
        ),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Impossible de retirer ce favori.",
      );
    } finally {
      setRemovingId("");
    }
  }

  return (
    <section className="page">
      <PageHeader
        title="Mes favoris"
        description="Retrouvez les offres que vous avez sauvegardées."
      />

      {isLoading && (
        <p className="empty-message" aria-live="polite">
          Chargement de vos favoris...
        </p>
      )}

      {!isLoading && errorMessage && (
        <p className="error-message" role="alert">
          {errorMessage}
        </p>
      )}

      {!isLoading && !errorMessage && favorites.length === 0 && (
        <div className="empty-message">
          <p>Vous n’avez pas encore de favori.</p>
          <Link className="button" to="/offres">
            Voir les offres
          </Link>
        </div>
      )}

      {!isLoading && favorites.length > 0 && (
        <div className="job-grid">
          {favorites.map((favorite) => (
            <article className="job-card" key={favorite.offer.id}>
              <h2>{favorite.offer.title}</h2>

              <p className="job-meta">
                {favorite.offer.company.name} —{" "}
                {favorite.offer.location}
              </p>

              <p>{favorite.offer.contractType}</p>

              <div className="job-card-actions">
                <Link
                  className="button"
                  to={`/offres/${favorite.offer.id}`}
                >
                  Voir l’offre
                </Link>

                <button
                  className="button button-secondary"
                  type="button"
                  disabled={removingId === favorite.offer.id}
                  onClick={() =>
                    removeFavorite(favorite.offer.id)
                  }
                >
                  {removingId === favorite.offer.id
                    ? "Suppression..."
                    : "Retirer des favoris"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
