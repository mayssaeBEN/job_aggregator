import { Link } from "react-router-dom";

export function Home() {
  return (
    <section className="page">
      <div className="simple-hero">
        <p className="tag">Projet en cours</p>
        <h1>Job Aggregator</h1>
        <p>
          Premier prototype frontend pour afficher quelques offres d'emploi et préparer les
          prochaines pages du projet.
        </p>
        <Link className="button" to="/offres">
          Voir les offres
        </Link>
      </div>
    </section>
  );
}
