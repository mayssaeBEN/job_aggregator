import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useSession } from "../auth/SessionContext";

export function AdminRoute({ children }: PropsWithChildren) {
  const location = useLocation();
  const { user, isLoading } = useSession();

  if (isLoading) {
    return (
      <section className="page">
        <p className="empty-message" aria-live="polite">
          Vérification de vos droits d’administration...
        </p>
      </section>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  if (user.role !== "ADMIN") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
