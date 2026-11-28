import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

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

type OffersResponse = {
  data: Offer[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

type Recommendation = {
  score: number;
  reasons: string[];
  offer: Offer;
};

type RecommendationsResponse = {
  data: Recommendation[];
  meta: {
    strategy: "profile" | "recent_offers";
    fallback: boolean;
    timedOut?: boolean;
    total: number;
    profile: {
      completeness: "empty" | "partial" | "ready";
      score: number;
      missingFields: string[];
    };
  };
};

type DashboardStats = {
  totalOffers: number;
  apprenticeshipOffers: number;
  remoteOffers: number;
  locationsInSample: number;
  medianCdiSalary: number | null;
  sampleSize: number;
};

function getAnnualSalaryValue(offer: Offer) {
  if (offer.salary.period !== "YEAR") {
    return null;
  }

  const { min, max } = offer.salary;

  if (min !== null && max !== null) {
    return (min + max) / 2;
  }

  return min ?? max;
}

function calculateMedian(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  const sortedValues = [...values].sort(
    (firstValue, secondValue) => firstValue - secondValue,
  );

  const middleIndex = Math.floor(sortedValues.length / 2);

  if (sortedValues.length % 2 === 0) {
    return (
      (sortedValues[middleIndex - 1] + sortedValues[middleIndex]) /
      2
    );
  }

  return sortedValues[middleIndex];
}

function formatSalary(value: number | null) {
  if (value === null) {
    return "Non disponible";
  }

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function Dashboard() {
  const { user } = useSession();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recommendations, setRecommendations] = useState<
    Recommendation[]
  >([]);
  const [recommendationMeta, setRecommendationMeta] =
    useState<RecommendationsResponse["meta"] | null>(null);

  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [isRecommendationsLoading, setIsRecommendationsLoading] =
    useState(true);

  const [statsError, setStatsError] = useState("");
  const [recommendationsError, setRecommendationsError] =
    useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadStats() {
      setIsStatsLoading(true);
      setStatsError("");

      try {
        /*
         * La première requête récupère un échantillon pouvant
         * contenir jusqu’à 100 offres pour calculer les statistiques.
         */
        const [
          offersResponse,
          apprenticeshipResponse,
          remoteResponse,
        ] = await Promise.all([
          apiRequest<OffersResponse>(
            "/offers?page=1&limit=100&sort=date",
            {
              signal: controller.signal,
            },
          ),

          apiRequest<OffersResponse>(
            "/offers?page=1&limit=1&contractType=APPRENTICESHIP",
            {
              signal: controller.signal,
            },
          ),

          apiRequest<OffersResponse>(
            "/offers?page=1&limit=1&remote=true",
            {
              signal: controller.signal,
            },
          ),
        ]);

        const locations = new Set(
          offersResponse.data
            .map((offer) => offer.location.trim())
            .filter(Boolean),
        );

        const cdiSalaries = offersResponse.data
          .filter((offer) => offer.contractType === "CDI")
          .map(getAnnualSalaryValue)
          .filter(
            (salary): salary is number => salary !== null,
          );

        setStats({
          totalOffers: offersResponse.meta.total,
          apprenticeshipOffers:
            apprenticeshipResponse.meta.total,
          remoteOffers: remoteResponse.meta.total,
          locationsInSample: locations.size,
          medianCdiSalary: calculateMedian(cdiSalaries),
          sampleSize: offersResponse.data.length,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setStatsError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les statistiques.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsStatsLoading(false);
        }
      }
    }

    /*
     * La recommandation est chargée séparément.
     * Ainsi, une panne de la fonctionnalité IA
     * ne bloque pas les statistiques du Dashboard.
     */
    async function loadRecommendations() {
      setIsRecommendationsLoading(true);
      setRecommendationsError("");

      try {
        const response =
          await apiRequest<RecommendationsResponse>(
            "/recommendations?limit=3",
            {
              signal: controller.signal,
            },
          );

        setRecommendations(response.data);
        setRecommendationMeta(response.meta);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setRecommendationsError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les recommandations.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsRecommendationsLoading(false);
        }
      }
    }

    void loadStats();
    void loadRecommendations();

    return () => {
      controller.abort();
    };
  }, []);

  return (
    <section className="page">
      <PageHeader
        title={`Bonjour ${user?.name ?? ""}`}
        description="Retrouvez les informations importantes du marché et les offres recommandées pour votre profil."
      />

      <section aria-labelledby="market-title">
        <h2 id="market-title">Tendances du marché</h2>

        {isStatsLoading && (
          <p className="empty-message" aria-live="polite">
            Chargement des statistiques...
          </p>
        )}

        {!isStatsLoading && statsError && (
          <p className="error-message" role="alert">
            {statsError}
          </p>
        )}

        {!isStatsLoading && !statsError && stats && (
          <>
            <div className="job-grid">
              <article className="job-card">
                <h3>Offres disponibles</h3>
                <p>{stats.totalOffers}</p>
              </article>

              <article className="job-card">
                <h3>Alternances</h3>
                <p>{stats.apprenticeshipOffers}</p>
              </article>

              <article className="job-card">
                <h3>Télétravail ou hybride</h3>
                <p>{stats.remoteOffers}</p>
              </article>

              <article className="job-card">
                <h3>Villes représentées</h3>
                <p>{stats.locationsInSample}</p>
              </article>

              <article className="job-card">
                <h3>Salaire médian CDI</h3>
                <p>{formatSalary(stats.medianCdiSalary)}</p>
              </article>

              <article className="job-card">
                <h3>Échantillon analysé</h3>
                <p>{stats.sampleSize} offres</p>
              </article>
            </div>

            <p className="form-help">
              Les statistiques de villes et de salaires sont
              calculées sur les {stats.sampleSize} offres les plus
              récentes.
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="recommendations-title">
        <h2 id="recommendations-title">
          Recommandations personnalisées
        </h2>

        {isRecommendationsLoading && (
          <p className="empty-message" aria-live="polite">
            Analyse de votre profil...
          </p>
        )}

        {!isRecommendationsLoading &&
          recommendationsError && (
            <div>
              <p className="error-message" role="alert">
                {recommendationsError}
              </p>

              <Link className="button" to="/offres">
                Consulter toutes les offres
              </Link>
            </div>
          )}

        {!isRecommendationsLoading &&
          !recommendationsError &&
          recommendationMeta?.fallback && (
            <p className="empty-message">
              Votre profil n’est pas encore assez complet. Les offres
              récentes sont affichées temporairement à la place de
              recommandations personnalisées.
            </p>
          )}

        {!isRecommendationsLoading &&
          !recommendationsError &&
          recommendations.length === 0 && (
            <p className="empty-message">
              Aucune recommandation n’est disponible actuellement.
            </p>
          )}

        {!isRecommendationsLoading &&
          !recommendationsError &&
          recommendations.length > 0 && (
            <div className="job-grid">
              {recommendations.map((recommendation) => (
                <article
                  className="job-card"
                  key={recommendation.offer.id}
                >
                  <h3>{recommendation.offer.title}</h3>

                  <p className="job-meta">
                    {recommendation.offer.company.name} —{" "}
                    {recommendation.offer.location}
                  </p>

                  <p>
                    Score de correspondance :{" "}
                    <strong>{recommendation.score}</strong>
                  </p>

                  {recommendation.reasons.length > 0 && (
                    <ul>
                      {recommendation.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}

                  <Link
                    className="button"
                    to={`/offres/${recommendation.offer.id}`}
                  >
                    Voir l’offre
                  </Link>
                </article>
              ))}
            </div>
          )}
      </section>
    </section>
  );
} 