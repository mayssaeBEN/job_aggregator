import { normalizeText } from "./text-normalization.js";

export type SkillDefinition = {
  name: string;
  aliases: string[];
};

export const DEFAULT_SKILL_DICTIONARY: SkillDefinition[] = [
  { name: "JavaScript", aliases: ["javascript", "js"] },
  { name: "TypeScript", aliases: ["typescript", "ts"] },
  { name: "Node.js", aliases: ["node.js", "nodejs", "node"] },
  { name: "React", aliases: ["react", "react.js", "reactjs"] },
  { name: "Vue.js", aliases: ["vue", "vue.js", "vuejs"] },
  { name: "Angular", aliases: ["angular"] },
  { name: "Python", aliases: ["python"] },
  { name: "Java", aliases: ["java"] },
  { name: "PHP", aliases: ["php"] },
  { name: "C#", aliases: ["c#", "c sharp"] },
  { name: "C++", aliases: ["c++", "cpp"] },
  { name: "Go", aliases: ["golang"] },
  { name: "Ruby", aliases: ["ruby"] },
  { name: "SQL", aliases: ["sql"] },
  { name: "MySQL", aliases: ["mysql"] },
  { name: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { name: "MongoDB", aliases: ["mongodb", "mongo"] },
  { name: "Docker", aliases: ["docker"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { name: "AWS", aliases: ["aws", "amazon web services"] },
  { name: "Git", aliases: ["git"] },
  { name: "REST API", aliases: ["rest api", "api rest", "restful"] },
  { name: "GraphQL", aliases: ["graphql"] },
  { name: "Prisma", aliases: ["prisma"] },
];

function containsAlias(text: string, alias: string) {
  const escaped = normalizeText(alias).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escaped}(?=$|\\s)`, "i").test(text);
}

export function extractSkills(
  text: string,
  dictionary: SkillDefinition[] = DEFAULT_SKILL_DICTIONARY,
) {
  const normalizedText = normalizeText(text);
  return dictionary
    .filter(({ aliases }) => aliases.some((alias) => containsAlias(normalizedText, alias)))
    .map(({ name }) => ({ name, normalizedName: normalizeText(name), isRequired: false }));
}
