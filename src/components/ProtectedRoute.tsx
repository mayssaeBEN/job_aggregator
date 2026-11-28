import { Navigate, useLocation } from "react-router-dom"; 
import type { PropsWithChildren } from "react";

import { useSession } from "../auth/SessionContext";

export function ProtectedRoute({
  children,
}: PropsWithChildren) {
  const location = useLocation();
  const { user, isLoading } = useSession();

  if (isLoading) {
    return (
      <section className="page">
        <p className="empty-message" aria-live="polite">
          Vérification de votre session...
        </p>
      </section>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{
          from: location.pathname,
        }}
      />
    );
  }

  return children;
} 