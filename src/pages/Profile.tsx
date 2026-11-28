import { useEffect, useRef, useState, type FormEvent,} from "react"; 

import { apiRequest } from "../api/client";
import { useSession } from "../auth/SessionContext";
import { PageHeader } from "../components/PageHeader";

type ContractType =
  | "CDI"
  | "CDD"
  | "FREELANCE"
  | "INTERNSHIP"
  | "APPRENTICESHIP"
  | "TEMPORARY"
  | "OTHER";

type RemotePreference =
  | "ONSITE"
  | "HYBRID"
  | "REMOTE"
  | "UNSPECIFIED";

type Profile = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: "USER" | "ADMIN";

  skills: Array<{
    id: string;
    name: string;
  }>;

  preferences: {
    preferredLocations: string[];
    contractTypes: ContractType[];
    salaryMin: number | null;
    remotePreference: RemotePreference | null;
    keywords: string[];
  };

  createdAt: string;
  updatedAt: string;
};

type ProfileResponse = {
  data: Profile;
};

const contractOptions: Array<{
  value: ContractType;
  label: string;
}> = [
  { value: "CDI", label: "CDI" },
  { value: "CDD", label: "CDD" },
  { value: "FREELANCE", label: "Freelance" },
  { value: "INTERNSHIP", label: "Stage" },
  { value: "APPRENTICESHIP", label: "Alternance" },
  { value: "TEMPORARY", label: "Intérim" },
  { value: "OTHER", label: "Autre" },
];

function parseList(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function joinList(values: string[]) {
  return values.join(", ");
}

export function Profile() {
  const { user, setUser } = useSession();

  const feedbackRef = useRef<HTMLDivElement | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [skills, setSkills] = useState("");

  const [preferredLocations, setPreferredLocations] =
    useState("");

  const [contractTypes, setContractTypes] = useState<
    ContractType[]
  >([]);

  const [salaryMin, setSalaryMin] = useState("");

  const [remotePreference, setRemotePreference] =
    useState<RemotePreference | "">("");

  const [keywords, setKeywords] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] =
    useState("");

  function fillForm(profile: Profile) {
    setEmail(profile.email);
    setName(profile.name);
    setLocation(profile.location ?? "");

    setSkills(
      joinList(
        profile.skills.map((skill) => skill.name),
      ),
    );

    setPreferredLocations(
      joinList(
        profile.preferences.preferredLocations,
      ),
    );

    setContractTypes(
      profile.preferences.contractTypes,
    );

    setSalaryMin(
      profile.preferences.salaryMin?.toString() ?? "",
    );

    setRemotePreference(
      profile.preferences.remotePreference ?? "",
    );

    setKeywords(
      joinList(profile.preferences.keywords),
    );
  }

  /*
   * Charge le profil lorsque la page s’ouvre.
   */
  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      setIsLoading(true);
      setErrorMessage("");
      setSuccessMessage("");

      try {
        const response =
          await apiRequest<ProfileResponse>(
            "/profile",
            {
              signal: controller.signal,
            },
          );

        fillForm(response.data);
      } catch (error) {
        if (
          error instanceof Error &&
          error.name === "AbortError"
        ) {
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Impossible de charger votre profil.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      controller.abort();
    };
  }, []);

  /*
   * Déplace automatiquement l’écran vers le message
   * de réussite ou d’erreur.
   */
  useEffect(() => {
    if (!errorMessage && !successMessage) {
      return;
    }

    feedbackRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [errorMessage, successMessage]);

  function toggleContract(
    contractType: ContractType,
  ) {
    setContractTypes((currentContracts) => {
      if (
        currentContracts.includes(contractType)
      ) {
        return currentContracts.filter(
          (contract) => contract !== contractType,
        );
      }

      return [
        ...currentContracts,
        contractType,
      ];
    });
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    const cleanedName = name.trim();

    if (cleanedName.length < 2) {
      setErrorMessage(
        "Le nom doit contenir au moins 2 caractères.",
      );
      return;
    }

    const parsedSalary =
      salaryMin.trim() === ""
        ? null
        : Number(salaryMin);

    if (
      parsedSalary !== null &&
      (
        !Number.isInteger(parsedSalary) ||
        parsedSalary < 0
      )
    ) {
      setErrorMessage(
        "Le salaire minimum doit être un nombre entier positif.",
      );
      return;
    }

    setIsSaving(true);

    try {
      const response =
        await apiRequest<ProfileResponse>(
          "/profile",
          {
            method: "PATCH",

            body: JSON.stringify({
              name: cleanedName,

              location:
                location.trim() || null,

              skills: parseList(skills),

              preferences: {
                preferredLocations:
                  parseList(preferredLocations),

                contractTypes,

                salaryMin: parsedSalary,

                remotePreference:
                  remotePreference || null,

                keywords:
                  parseList(keywords),
              },
            }),
          },
        );

      /*
       * Replace les champs avec les données réellement
       * enregistrées par le backend.
       */
      fillForm(response.data);

      /*
       * Met directement à jour le nom et la localisation
       * dans la session React.
       *
       * Cela évite de rappeler /auth/me après le PATCH.
       */
      if (user) {
        setUser({
          ...user,
          name: response.data.name,
          location: response.data.location,
          updatedAt: response.data.updatedAt,
        });
      }

      setSuccessMessage(
        "Votre profil et vos préférences ont bien été enregistrés.",
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Impossible d’enregistrer votre profil.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <section className="page">
        <p
          className="empty-message"
          aria-live="polite"
        >
          Chargement de votre profil...
        </p>
      </section>
    );
  }

  return (
    <section className="page">
      <PageHeader
        title="Mon profil"
        description="Renseignez vos compétences et vos préférences pour améliorer la pertinence des recommandations."
      />

      <div
        ref={feedbackRef}
        className="profile-feedback"
        aria-live="polite"
        aria-atomic="true"
      >
        {errorMessage && (
          <p
            className="error-message"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        {successMessage && (
          <p
            className="success-message"
            role="status"
          >
            {successMessage}
          </p>
        )}
      </div>

      <form
        className="form-card"
        onSubmit={handleSubmit}
      >
        <label htmlFor="profile-email">
          Adresse email

          <input
            id="profile-email"
            name="email"
            type="email"
            value={email}
            readOnly
          />
        </label>

        <label htmlFor="profile-name">
          Nom complet

          <input
            id="profile-name"
            name="name"
            type="text"
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
            required
          />
        </label>

        <label htmlFor="profile-location">
          Localisation actuelle

          <input
            id="profile-location"
            name="location"
            type="text"
            maxLength={191}
            placeholder="Paris"
            value={location}
            onChange={(event) =>
              setLocation(event.target.value)
            }
          />
        </label>

        <label htmlFor="profile-skills">
          Compétences

          <input
            id="profile-skills"
            name="skills"
            type="text"
            placeholder="React, TypeScript, Node.js"
            value={skills}
            onChange={(event) =>
              setSkills(event.target.value)
            }
          />
        </label>

        <p className="form-help">
          Sépare les compétences par des virgules.
        </p>

        <label htmlFor="preferred-locations">
          Lieux recherchés

          <input
            id="preferred-locations"
            name="preferredLocations"
            type="text"
            placeholder="Paris, Lyon, Bordeaux"
            value={preferredLocations}
            onChange={(event) =>
              setPreferredLocations(
                event.target.value,
              )
            }
          />
        </label>

        <fieldset className="profile-fieldset">
          <legend>
            Types de contrat recherchés
          </legend>

          <div className="profile-checkbox-grid">
            {contractOptions.map((option) => (
              <label
                className="profile-checkbox"
                key={option.value}
              >
                <input
                  type="checkbox"
                  name="contractTypes"
                  value={option.value}
                  checked={contractTypes.includes(
                    option.value,
                  )}
                  onChange={() =>
                    toggleContract(option.value)
                  }
                />

                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="salary-min">
          Salaire minimum annuel

          <input
            id="salary-min"
            name="salaryMin"
            type="number"
            min="0"
            max="1000000"
            step="1000"
            placeholder="40000"
            value={salaryMin}
            onChange={(event) =>
              setSalaryMin(event.target.value)
            }
          />
        </label>

        <label htmlFor="remote-preference">
          Préférence de télétravail

          <select
            id="remote-preference"
            name="remotePreference"
            value={remotePreference}
            onChange={(event) =>
              setRemotePreference(
                event.target.value as
                  | RemotePreference
                  | "",
              )
            }
          >
            <option value="">
              Aucune préférence
            </option>

            <option value="ONSITE">
              Sur site
            </option>

            <option value="HYBRID">
              Hybride
            </option>

            <option value="REMOTE">
              Télétravail
            </option>

            <option value="UNSPECIFIED">
              Non précisé
            </option>
          </select>
        </label>

        <label htmlFor="profile-keywords">
          Mots-clés recherchés

          <input
            id="profile-keywords"
            name="keywords"
            type="text"
            placeholder="frontend, SaaS, e-commerce"
            value={keywords}
            onChange={(event) =>
              setKeywords(event.target.value)
            }
          />
        </label>

        <p className="form-help">
          Sépare les mots-clés par des virgules.
        </p>

        <button
          className="button"
          type="submit"
          disabled={isSaving}
          aria-busy={isSaving}
        >
          {isSaving
            ? "Enregistrement en cours..."
            : "Enregistrer mon profil"}
        </button>
      </form>
    </section>
  );
} 