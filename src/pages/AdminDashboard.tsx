import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { PageHeader } from "../components/PageHeader";

type OfferStatus = "ACTIVE" | "ARCHIVED" | "EXPIRED";

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type AdminUser = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: "USER" | "ADMIN";
  createdAt: string;
};

type AdminOffer = {
  id: string;
  title: string;
  company: { name: string };
  location: string;
  contractType: string;
  status: OfferStatus;
  source: { name: string };
  updatedAt: string;
};

type PageResponse<T> = {
  data: T[];
  meta: PaginationMeta;
};

type OfferResponse = {
  data: AdminOffer;
};

const PAGE_SIZE = 10;

const statusLabels: Record<OfferStatus, string> = {
  ACTIVE: "Active",
  ARCHIVED: "Archivée",
  EXPIRED: "Expirée",
};

const emptyPagination: PaginationMeta = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function AdminDashboard() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [offers, setOffers] = useState<AdminOffer[]>([]);
  const [usersMeta, setUsersMeta] = useState(emptyPagination);
  const [offersMeta, setOffersMeta] = useState(emptyPagination);
  const [usersPage, setUsersPage] = useState(1);
  const [offersPage, setOffersPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OfferStatus | "">("");
  const [isUsersLoading, setIsUsersLoading] = useState(true);
  const [isOffersLoading, setIsOffersLoading] = useState(true);
  const [updatingOfferId, setUpdatingOfferId] = useState<string | null>(null);
  const [usersError, setUsersError] = useState("");
  const [offersError, setOffersError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setIsUsersLoading(true);
      setUsersError("");

      try {
        const response = await apiRequest<PageResponse<AdminUser>>(
          `/admin/users?page=${usersPage}&limit=${PAGE_SIZE}`,
          { signal: controller.signal },
        );
        setUsers(response.data);
        setUsersMeta(response.meta);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setUsersError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les utilisateurs.",
        );
      } finally {
        if (!controller.signal.aborted) setIsUsersLoading(false);
      }
    }

    void loadUsers();
    return () => controller.abort();
  }, [usersPage]);

  const loadOffers = useCallback(
    async (signal?: AbortSignal) => {
      setIsOffersLoading(true);
      setOffersError("");

      try {
        const parameters = new URLSearchParams({
          page: String(offersPage),
          limit: String(PAGE_SIZE),
        });
        if (statusFilter) parameters.set("status", statusFilter);

        const response = await apiRequest<PageResponse<AdminOffer>>(
          `/admin/offers?${parameters.toString()}`,
          { signal },
        );
        setOffers(response.data);
        setOffersMeta(response.meta);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setOffersError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les offres.",
        );
      } finally {
        if (!signal?.aborted) setIsOffersLoading(false);
      }
    },
    [offersPage, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOffers(controller.signal);
    return () => controller.abort();
  }, [loadOffers]);

  async function updateStatus(offer: AdminOffer, status: OfferStatus) {
    if (status === offer.status) return;

    setUpdatingOfferId(offer.id);
    setOffersError("");
    setSuccessMessage("");

    try {
      const response = await apiRequest<OfferResponse>(
        `/admin/offers/${offer.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setOffers((currentOffers) =>
        currentOffers.map((currentOffer) =>
          currentOffer.id === offer.id ? response.data : currentOffer,
        ),
      );
      setSuccessMessage(
        `Le statut de « ${offer.title} » est maintenant ${statusLabels[status].toLowerCase()}.`,
      );

      if (statusFilter && status !== statusFilter) {
        await loadOffers();
      }
    } catch (error) {
      setOffersError(
        error instanceof Error
          ? error.message
          : "Impossible de modifier le statut de l’offre.",
      );
    } finally {
      setUpdatingOfferId(null);
    }
  }

  return (
    <section className="page admin-page">
      <PageHeader
        title="Administration"
        description="Gérez les utilisateurs et modérez le cycle de vie des offres d’emploi."
      />

      <section className="admin-summary" aria-label="Résumé de l’administration">
        <article>
          <strong>{usersMeta.total}</strong>
          <span>utilisateurs</span>
        </article>
        <article>
          <strong>{offersMeta.total}</strong>
          <span>offres affichées</span>
        </article>
      </section>

      <section className="admin-section" aria-labelledby="admin-users-title">
        <div className="admin-section-header">
          <div>
            <h2 id="admin-users-title">Utilisateurs</h2>
            <p>Comptes inscrits et rôles associés.</p>
          </div>
        </div>

        {isUsersLoading && <p className="empty-message">Chargement des utilisateurs...</p>}
        {!isUsersLoading && usersError && (
          <p className="error-message" role="alert">{usersError}</p>
        )}
        {!isUsersLoading && !usersError && (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Utilisateur</th>
                  <th scope="col">Localisation</th>
                  <th scope="col">Rôle</th>
                  <th scope="col">Inscription</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </td>
                    <td>{user.location ?? "Non renseignée"}</td>
                    <td>
                      <span className={`status-badge status-${user.role.toLowerCase()}`}>
                        {user.role === "ADMIN" ? "Administrateur" : "Utilisateur"}
                      </span>
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          meta={usersMeta}
          onPrevious={() => setUsersPage((page) => page - 1)}
          onNext={() => setUsersPage((page) => page + 1)}
        />
      </section>

      <section className="admin-section" aria-labelledby="admin-offers-title">
        <div className="admin-section-header">
          <div>
            <h2 id="admin-offers-title">Modération des offres</h2>
            <p>Consultez les sources et contrôlez le statut de publication.</p>
          </div>
          <label className="admin-filter">
            Statut
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as OfferStatus | "");
                setOffersPage(1);
                setSuccessMessage("");
              }}
            >
              <option value="">Tous les statuts</option>
              <option value="ACTIVE">Actives</option>
              <option value="ARCHIVED">Archivées</option>
              <option value="EXPIRED">Expirées</option>
            </select>
          </label>
        </div>

        {successMessage && (
          <p className="success-message" role="status">{successMessage}</p>
        )}
        {isOffersLoading && <p className="empty-message">Chargement des offres...</p>}
        {!isOffersLoading && offersError && (
          <p className="error-message" role="alert">{offersError}</p>
        )}
        {!isOffersLoading && !offersError && offers.length === 0 && (
          <p className="empty-message">Aucune offre ne correspond à ce statut.</p>
        )}
        {!isOffersLoading && !offersError && offers.length > 0 && (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Offre</th>
                  <th scope="col">Source</th>
                  <th scope="col">Localisation</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => (
                  <tr key={offer.id}>
                    <td>
                      <strong>{offer.title}</strong>
                      <span>{offer.company.name} · {offer.contractType}</span>
                    </td>
                    <td>{offer.source.name}</td>
                    <td>{offer.location}</td>
                    <td>
                      <label className="status-control">
                        <span className="sr-only">Statut de {offer.title}</span>
                        <select
                          value={offer.status}
                          disabled={updatingOfferId === offer.id}
                          onChange={(event) =>
                            void updateStatus(offer, event.target.value as OfferStatus)
                          }
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="ARCHIVED">Archivée</option>
                          <option value="EXPIRED">Expirée</option>
                        </select>
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          meta={offersMeta}
          onPrevious={() => setOffersPage((page) => page - 1)}
          onNext={() => setOffersPage((page) => page + 1)}
        />
      </section>
    </section>
  );
}

function Pagination({
  meta,
  onPrevious,
  onNext,
}: {
  meta: PaginationMeta;
  onPrevious: () => void;
  onNext: () => void;
}) {
  if (meta.totalPages <= 1) return null;

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="button button-secondary"
        type="button"
        disabled={!meta.hasPreviousPage}
        onClick={onPrevious}
      >
        Précédent
      </button>
      <p>Page {meta.page} sur {meta.totalPages}</p>
      <button
        className="button button-secondary"
        type="button"
        disabled={!meta.hasNextPage}
        onClick={onNext}
      >
        Suivant
      </button>
    </nav>
  );
}
