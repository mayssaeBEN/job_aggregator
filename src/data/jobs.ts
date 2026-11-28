export type ContractType = "CDI" | "Stage" | "Alternance";

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  contract: ContractType;
  salary: number;
  description: string;
};

export const jobs: Job[] = [];
