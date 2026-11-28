import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { apiRequest } from "../api/client";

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
  originalUrl: string;
  publishedAt: string;
  source: {
    id: string;
    name: string;
  };
  skills: Array<{
    id: string;
    name: string;
    isRequired: boolean;
  }>;
};

type OfferResponse = {
  data: Offer;
};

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

export function JobDetail() {
  const { id } = useParams();

  const [offer, setOffer] = useState<Offer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadOffer() {
      if (!id) {
        setErrorMessage("Identifiant de l’offre manquant.");
        setIsLoading(false);
        return;
      }

      try {
        const response = await apiRequest<OfferResponse>(`/offers/${id}`);
        setOffer(response.data);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Impossible de charger cette offre.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    void loadOffer();
  }, [id]);

  if (isLoading) {
    return (
      <section className="page">
        <p className="empty-message">Chargement de l’offre...</p>
      </section>
    );
  }

  if (errorMessage || !offer) {
    return (
      <section className="page">
        <h1>Offre introuvable</h1>

        <p className="empty-message" role="alert">
          {errorMessage || "Cette offre n’existe pas."}
        </p>

        <Link className="button" to="/offres">
          Retour aux offres
        </Link>
      </section>
    );
  }

  return (
    <section className="page">
      <Link className="back-link" to="/offres">
        ← Retour aux offres
      </Link>

      <article className="detail-main">
        <h1>{offer.title}</h1>

        <p>
          <strong>Entreprise :</strong> {offer.company.name}
        </p>

        <p>
          <strong>Localisation :</strong> {offer.location}
        </p>

        <p>
          <strong>Contrat :</strong>{" "}
          {contractLabels[offer.contractType] ?? offer.contractType}
        </p>

        <p>
          <strong>Organisation :</strong>{" "}
          {remoteLabels[offer.remoteMode] ?? offer.remoteMode}
        </p>

        <p>
          <strong>Salaire :</strong> {formatSalary(offer.salary)}
        </p>

        <p>
          <strong>Date de publication :</strong>{" "}
          {new Date(offer.publishedAt).toLocaleDateString("fr-FR")}
        </p>

        <p>
          <strong>Source :</strong> {offer.source.name}
        </p>

        {offer.skills.length > 0 && (
          <div>
            <h2>Compétences recherchées</h2>

            <ul>
              {offer.skills.map((skill) => (
                <li key={skill.id}>
                  {skill.name}
                  {skill.isRequired ? " — requise" : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h2>Description</h2>
          <p>{offer.description}</p>
        </div>

        <a
          className="button"
          href={offer.originalUrl}
          target="_blank"
          rel="noreferrer"
        >
          Postuler sur le site d’origine
        </a>
      </article>
    </section>
  );
} 