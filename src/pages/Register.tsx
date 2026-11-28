import { useState, type FormEvent } from "react"; 
import { Link, useNavigate } from "react-router-dom";

import { apiRequest } from "../api/client";
import {
  useSession,
  type User,
} from "../auth/SessionContext";
import { PageHeader } from "../components/PageHeader";

type RegisterResponse = {
  data: {
    user: User;
  };
};

function validatePassword(password: string) {
  if (password.length < 12) {
    return "Le mot de passe doit contenir au moins 12 caractères.";
  }

  if (!/[a-z]/.test(password)) {
    return "Le mot de passe doit contenir une lettre minuscule.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Le mot de passe doit contenir une lettre majuscule.";
  }

  if (!/[0-9]/.test(password)) {
    return "Le mot de passe doit contenir un chiffre.";
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Le mot de passe doit contenir un caractère spécial.";
  }

  return null;
}

export function Register() {
  const navigate = useNavigate();
  const { setUser } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [
    passwordConfirmation,
    setPasswordConfirmation,
  ] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setErrorMessage("");

    const cleanedName = name.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      setErrorMessage(
        "Le nom doit contenir au moins 2 caractères.",
      );
      return;
    }

    const passwordError = validatePassword(password);

    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    if (password !== passwordConfirmation) {
      setErrorMessage(
        "Les deux mots de passe ne correspondent pas.",
      );
      return;
    }

    setIsLoading(true);

    try {
      const response = await apiRequest<RegisterResponse>(
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            name: cleanedName,
            email: cleanedEmail,
            password,
          }),
        },
      );

      /*
       * Le backend connecte automatiquement
       * l’utilisateur après la création du compte.
       */
      setUser(response.data.user);

      navigate("/offres");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Impossible de créer le compte.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="auth-page">
      <PageHeader
        title="Créer un compte"
        description="Inscrivez-vous pour enregistrer vos offres et personnaliser votre recherche."
      />

      <form className="form-card" onSubmit={handleSubmit}>
        <label htmlFor="register-name">
          Nom complet
          <input
            id="register-name"
            name="name"
            type="text"
            placeholder="Nom Prénom"
            autoComplete="name"
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
            required
          />
        </label>

        <label htmlFor="register-email">
          Email
          <input
            id="register-email"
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

        <label htmlFor="register-password">
          Mot de passe
          <input
            id="register-password"
            name="password"
            type="password"
            placeholder="12 caractères minimum"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
          />
        </label>

        <p className="form-help">
          Le mot de passe doit contenir au moins
          12 caractères, une majuscule, une minuscule,
          un chiffre et un caractère spécial.
        </p>

        <label htmlFor="password-confirmation">
          Confirmer le mot de passe
          <input
            id="password-confirmation"
            name="passwordConfirmation"
            type="password"
            placeholder="Répétez le mot de passe"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={passwordConfirmation}
            onChange={(event) =>
              setPasswordConfirmation(event.target.value)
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
            ? "Création du compte..."
            : "S’inscrire"}
        </button>

        <p>
          Déjà inscrit ?{" "}
          <Link to="/connexion">
            Se connecter
          </Link>
        </p>
      </form>
    </section>
  );
} 