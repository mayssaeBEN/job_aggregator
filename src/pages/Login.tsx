import { useState, type FormEvent } from "react"; 
import { Link, useNavigate } from "react-router-dom";

import { apiRequest } from "../api/client";
import {
  useSession,
  type User,
} from "../auth/SessionContext";
import { PageHeader } from "../components/PageHeader";

type LoginResponse = {
  data: {
    user: User;
  };
};

export function Login() {
  const navigate = useNavigate();
  const { setUser } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setErrorMessage("");
    setIsLoading(true);

    try {
      const response = await apiRequest<LoginResponse>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        },
      );

      /*
       * Le backend a créé le cookie de session.
       * On enregistre aussi immédiatement l’utilisateur
       * dans le contexte React.
       */
      setUser(response.data.user);

      navigate("/offres");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Impossible de se connecter.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="auth-page">
      <PageHeader
        title="Connexion"
        description="Connectez-vous pour accéder à votre espace personnel."
      />

      <form className="form-card" onSubmit={handleSubmit}>
        <label htmlFor="login-email">
          Email
          <input
            id="login-email"
            name="email"
            type="email"
            placeholder="utilisateur@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            required
          />
        </label>

        <label htmlFor="login-password">
          Mot de passe
          <input
            id="login-password"
            name="password"
            type="password"
            placeholder="••••••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
          />
        </label>

        {errorMessage && (
          <p className="error-message" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          className="button"
          type="submit"
          disabled={isLoading}
        >
          {isLoading
            ? "Connexion en cours..."
            : "Se connecter"}
        </button>

        <p>
          Pas encore de compte ?{" "}
          <Link to="/inscription">
            Créer un compte
          </Link>
        </p>
      </form>
    </section>
  );
} 