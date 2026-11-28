import { useState, type PropsWithChildren } from "react";
import { NavLink, useNavigate, type NavLinkRenderProps,} from "react-router-dom"; 

import { useSession } from "../auth/SessionContext";

const publicLinks = [
  {
    to: "/",
    label: "Accueil",
  },
  {
    to: "/offres",
    label: "Offres",
  },
];

function getNavLinkClassName({
  isActive,
}: NavLinkRenderProps) {
  return isActive ? "active" : undefined;
}

export function Layout({
  children,
}: PropsWithChildren) {
  const navigate = useNavigate();

  const {
    user,
    isLoading,
    logout,
  } = useSession();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] =
    useState(false);
  const [logoutError, setLogoutError] =
    useState("");

  function closeMenu() {
    setIsOpen(false);
  }

  async function handleLogout() {
    setLogoutError("");
    setIsLoggingOut(true);

    try {
      await logout();

      closeMenu();
      navigate("/connexion");
    } catch {
      setLogoutError(
        "Impossible de vous déconnecter. Veuillez réessayer.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <NavLink
          className="brand"
          to="/"
          onClick={closeMenu}
        >
          Job Aggregator
        </NavLink>

        <button
          className="mobile-menu-button"
          type="button"
          onClick={() =>
            setIsOpen((currentValue) => !currentValue)
          }
          aria-expanded={isOpen}
          aria-controls="main-navigation"
          aria-label={
            isOpen
              ? "Fermer le menu principal"
              : "Ouvrir le menu principal"
          }
        >
          Menu
        </button>

        <nav
          id="main-navigation"
          className={`main-nav ${
            isOpen ? "is-open" : ""
          }`}
          aria-label="Navigation principale"
        >
          {publicLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={getNavLinkClassName}
              onClick={closeMenu}
            >
              {link.label}
            </NavLink>
          ))}

          {isLoading ? (
            <span
              className="nav-user"
              aria-live="polite"
            >
              Vérification de la session...
            </span>
          ) : user ? (
            <>
              <NavLink
                to="/dashboard"
                className={getNavLinkClassName}
                onClick={closeMenu}
              >
                Dashboard
              </NavLink>

              <NavLink
                to="/favoris"
                className={getNavLinkClassName}
                onClick={closeMenu}
              >
                Mes favoris
              </NavLink>

              <NavLink
                to="/profil"
                className={getNavLinkClassName}
                onClick={closeMenu}
              >
                Mon profil
              </NavLink>

              {user.role === "ADMIN" && (
                <NavLink
                  to="/admin"
                  className={getNavLinkClassName}
                  onClick={closeMenu}
                >
                  Administration
                </NavLink>
              )}

              <span className="nav-user">
                Bonjour {user.name}
              </span>

              <button
                className="nav-button"
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut
                  ? "Déconnexion..."
                  : "Déconnexion"}
              </button>
            </>
          ) : (
            <>
              <NavLink
                to="/connexion"
                className={getNavLinkClassName}
                onClick={closeMenu}
              >
                Connexion
              </NavLink>

              <NavLink
                to="/inscription"
                className={getNavLinkClassName}
                onClick={closeMenu}
              >
                Inscription
              </NavLink>
            </>
          )}
        </nav>
      </header>

      {logoutError && (
        <p className="nav-error" role="alert">
          {logoutError}
        </p>
      )}

      <main>{children}</main>
    </div>
  );
} 