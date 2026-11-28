import { Link } from "react-router-dom";
import { Job } from "../data/jobs";
import { formatSalary } from "../utils/format";

type JobCardProps = {
  job: Job;
};

export function JobCard({ job }: JobCardProps) {
  return (
    <article className="job-card">
      <h2>{job.title}</h2>
      <p className="job-meta">{job.company} - {job.location}</p>
      <p>{job.contract} - {formatSalary(job.salary)}</p>
      <p>{job.description}</p>
      <Link className="button" to={`/offres/${job.id}`}>
        Voir l'offre
      </Link>
    </article>
  );
}
