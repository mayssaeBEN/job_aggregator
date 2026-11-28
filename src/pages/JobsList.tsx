import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { apiRequest } from "../api/client";
import { useSession } from "../auth/SessionContext";
import { PageHeader } from "../components/PageHeader";

type Offer = {
  id: string;
  title: string;
  company: {
    id: string;
    name: string;
    logoUrl: string | null;
  };
  location: string;
  contractType: string;
  salary: {
    min: number | null;
    max: number | null;
    currency: string;
    period: string;
  };
  remoteMode: string;
  description: string;
  publishedAt: string;
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type OffersResponse = {
  data: Offer[];
  meta: PaginationMeta;
};

type FavoritesResponse = {
  data: Array<{
    offer: Offer;
  }>;
};

const PAGE_SIZE = 3;

const contractLabels: Record<string, string> = {
  CDI: "CDI",
  CDD: "CDD",
  FREELANCE: "Freelance",
  INTERNSHIP: "Stage",
  APPRENTICESHIP: "Alternance",
  TEMPORARY: "Intérim",
  OTHER: "Autre",
};

const remoteLabels: Record<string, string> = {
  REMOTE: "Télétravail",
  HYBRID: "Hybride",
  ONSITE: "Sur site",
  UNSPECIFIED: "Non précisé",
};

function formatSalary(salary: Offer["salary"]) {
  const { min, max, currency, period } = salary;

  if (min === null && max === null) {
    return "Salaire non renseigné";
  }

  const formatter = new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency || "EUR",
    maximumFractionDigits: 0,
  });

  const periodLabels: Record<string, string> = {
    YEAR: " / an",
    MONTH: " / mois",
    DAY: " / jour",
    HOUR: " / heure",
  };

  const periodLabel = periodLabels[period] ?? "";

  if (min !== null && max !== null) {
    return `${formatter.format(min)} – ${formatter.format(max)}${periodLabel}`;
  }

  if (min !== null) {
    return `À partir de ${formatter.format(min)}${periodLabel}`;
  }

  return `Jusqu’à ${formatter.format(max as number)}${periodLabel}`;
}

function getPageFromParameters(searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");

  if (!Number.isInteger(page) || page < 1) {
    return 1;
  }

  return page;
}

export function JobsList() {
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();

  const queryString = searchParams.toString();

  const [search, setSearch] = useState(
    () => searchParams.get("search") ?? "",
  );

  const [location, setLocation] = useState(
    () => searchParams.get("location") ?? "",
  );

  const [contractType, setContractType] = useState(
    () => searchParams.get("contractType") ?? "",
  );

  const [salaryMin, setSalaryMin] = useState(
    () => searchParams.get("salaryMin") ?? "",
  );

  const [remote, setRemote] = useState(
    () => searchParams.get("remote") ?? "",
  );

  const [sort, setSort] = useState(
    () => searchParams.get("sort") ?? "date",
  );

  const [offers, setOffers] = useState<Offer[]>([]);

  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoriteLoadingId, setFavoriteLoadingId] = useState("");
  const [favoriteError, setFavoriteError] = useState("");

  useEffect(() => {
    if (!user) {
      setFavoriteIds([]);
      return;
    }

    async function loadFavorites() {
      try {
        const response =
          await apiRequest<FavoritesResponse>("/favorites");

        setFavoriteIds(
          response.data.map((favorite) => favorite.offer.id),
        );
      } catch {
        setFavoriteError("Impossible de charger vos favoris.");
      }
    }

    void loadFavorites();
  }, [user]);

  /*
   * Cette partie synchronise les champs du formulaire avec l’URL.
   * Elle permet notamment d’utiliser les boutons précédent/suivant
   * du navigateur sans désynchroniser l’interface.
   */
  useEffect(() => {
    const parameters = new URLSearchParams(queryString);

    setSearch(parameters.get("search") ?? "");
    setLocation(parameters.get("location") ?? "");
    setContractType(parameters.get("contractType") ?? "");
    setSalaryMin(parameters.get("salaryMin") ?? "");
    setRemote(parameters.get("remote") ?? "");
    setSort(parameters.get("sort") ?? "date");
  }, [queryString]);

  /*
   * Chaque fois que les paramètres de l’URL changent,
   * une nouvelle requête est envoyée à l’API.
   */
  useEffect(() => {
    const controller = new AbortController();

    async function loadOffers() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const parameters = new URLSearchParams(queryString);

        parameters.set(
          "page",
          String(getPageFromParameters(parameters)),
        );

        parameters.set("limit", String(PAGE_SIZE));

        if (!parameters.has("sort")) {
          parameters.set("sort", "date");
        }

        const response = await apiRequest<OffersResponse>(
          `/offers?${parameters.toString()}`,
          {
            signal: controller.signal,
          },
        );

        setOffers(response.data);
        setPagination(response.meta);
      } catch (error) {
        /*
         * Lorsque l’utilisateur change rapidement de filtre,
         * l’ancienne requête est annulée. Ce n’est pas une erreur
         * à afficher dans l’interface.
         */
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setOffers([]);

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Impossible de charger les offres.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadOffers();

    return () => {
      controller.abort();
    };
  }, [queryString]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parameters = new URLSearchParams();

    const cleanedSearch = search.trim();
    const cleanedLocation = location.trim();
    const cleanedSalaryMin = salaryMin.trim();

    if (cleanedSearch) {
      parameters.set("search", cleanedSearch);
    }

    if (cleanedLocation) {
      parameters.set("location", cleanedLocation);
    }

    if (contractType) {
      parameters.set("contractType", contractType);
    }

    if (cleanedSalaryMin) {
      parameters.set("salaryMin", cleanedSalaryMin);
    }

    if (remote) {
      parameters.set("remote", remote);
    }

    parameters.set("sort", sort);
    parameters.set("page", "1");

    setSearchParams(parameters);
  }

  function handleReset() {
    setSearch("");
    setLocation("");
    setContractType("");
    setSalaryMin("");
    setRemote("");
    setSort("date");

    setSearchParams({
      sort: "date",
      page: "1",
    });
  }

  function changePage(newPage: number) {
    const parameters = new URLSearchParams(searchParams);

    parameters.set("page", String(newPage));

    setSearchParams(parameters);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function handleFavorite(offerId: string) {
    const isFavorite = favoriteIds.includes(offerId);

    setFavoriteLoadingId(offerId);
    setFavoriteError("");

    try {
      await apiRequest(`/favorites/${offerId}`, {
        method: isFavorite ? "DELETE" : "POST",
      });

      setFavoriteIds((currentIds) =>
        isFavorite
          ? currentIds.filter((id) => id !== offerId)
          : [...currentIds, offerId],
      );
    } catch (error) {
      setFavoriteError(
        error instanceof Error
          ? error.message
          : "Impossible de modifier ce favori.",
      );
    } finally {
      setFavoriteLoadingId("");
    }
  }

  return (
    <section className="page">
      <PageHeader
        title="Liste des offres"
        description={`${pagination.total} offre${
          pagination.total > 1 ? "s" : ""
        } disponible${pagination.total > 1 ? "s" : ""}.`}
      />

      <form className="filters-form" onSubmit={handleSubmit}>
        <label htmlFor="search">
          Métier ou compétence
          <input
            id="search"
            name="search"
            type="search"
            placeholder="Développeur React, Java..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <label htmlFor="location">
          Localisation
          <input
            id="location"
            name="location"
            type="text"
            placeholder="Paris, Lyon..."
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
        </label>

        <label htmlFor="contractType">
          Type de contrat
          <select
            id="contractType"
            name="contractType"
            value={contractType}
            onChange={(event) =>
              setContractType(event.target.value)
            }
          >
            <option value="">Tous les contrats</option>
            <option value="CDI">CDI</option>
            <option value="CDD">CDD</option>
            <option value="INTERNSHIP">Stage</option>
            <option value="APPRENTICESHIP">Alternance</option>
            <option value="FREELANCE">Freelance</option>
            <option value="TEMPORARY">Intérim</option>
          </select>
        </label>

        <label htmlFor="salaryMin">
          Salaire minimum annuel
          <input
            id="salaryMin"
            name="salaryMin"
            type="number"
            min="0"
            step="1000"
            placeholder="40000"
            value={salaryMin}
            onChange={(event) => setSalaryMin(event.target.value)}
          />
        </label>

        <label htmlFor="remote">
          Télétravail
          <select
            id="remote"
            name="remote"
            value={remote}
            onChange={(event) => setRemote(event.target.value)}
          >
            <option value="">Toutes les organisations</option>
            <option value="true">
              Télétravail ou hybride
            </option>
            <option value="false">Sur site uniquement</option>
          </select>
        </label>

        <label htmlFor="sort">
          Trier les résultats
          <select
            id="sort"
            name="sort"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="date">Plus récentes</option>
            <option value="date_asc">Plus anciennes</option>
            <option value="salary_desc">
              Salaire décroissant
            </option>
            <option value="salary_asc">
              Salaire croissant
            </option>
            <option value="relevance">Pertinence</option>
          </select>
        </label>

        <div className="filters-actions">
          <button
            className="button"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? "Recherche..." : "Rechercher"}
          </button>

          <button
            className="button button-secondary"
            type="button"
            onClick={handleReset}
            disabled={isLoading}
          >
            Réinitialiser
          </button>
        </div>
      </form>

      {isLoading && (
        <p className="empty-message" aria-live="polite">
          Chargement des offres...
        </p>
      )}

      {!isLoading && errorMessage && (
        <p className="empty-message" role="alert">
          {errorMessage}
        </p>
      )}

      {favoriteError && (
        <p className="error-message" role="alert">
          {favoriteError}
        </p>
      )}

      {!isLoading && !errorMessage && offers.length === 0 && (
        <p className="empty-message">
          Aucune offre ne correspond à votre recherche.
        </p>
      )}

      {!isLoading && !errorMessage && offers.length > 0 && (
        <>
          <div className="job-grid">
            {offers.map((offer) => {
              const shortDescription =
                offer.description.length > 180
                  ? `${offer.description.slice(0, 180)}…`
                  : offer.description;

              return (
                <article className="job-card" key={offer.id}>
                  <h2>{offer.title}</h2>

                  <p className="job-meta">
                    {offer.company.name} — {offer.location}
                  </p>

                  <p>
                    {contractLabels[offer.contractType] ??
                      offer.contractType}
                  </p>

                  <p>
                    {remoteLabels[offer.remoteMode] ??
                      offer.remoteMode}
                  </p>

                  <p>{formatSalary(offer.salary)}</p>

                  <p>{shortDescription}</p>

                  <div className="job-card-actions">
                    <Link
                      className="button"
                      to={`/offres/${offer.id}`}
                    >
                      Voir l’offre
                    </Link>

                    {user && (
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={favoriteLoadingId === offer.id}
                        onClick={() => handleFavorite(offer.id)}
                      >
                        {favoriteLoadingId === offer.id
                          ? "Enregistrement..."
                          : favoriteIds.includes(offer.id)
                            ? "Retirer des favoris"
                            : "Ajouter aux favoris"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <nav
            className="pagination"
            aria-label="Pagination des offres"
          >
            <button
              className="button button-secondary"
              type="button"
              disabled={
                isLoading || !pagination.hasPreviousPage
              }
              onClick={() =>
                changePage(pagination.page - 1)
              }
            >
              ← Précédent
            </button>

            <p aria-live="polite">
              Page {pagination.page} sur{" "}
              {Math.max(pagination.totalPages, 1)}
            </p>

            <button
              className="button button-secondary"
              type="button"
              disabled={isLoading || !pagination.hasNextPage}
              onClick={() =>
                changePage(pagination.page + 1)
              }
            >
              Suivant →
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
