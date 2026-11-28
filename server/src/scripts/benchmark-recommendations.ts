import { benchmarkRecommendationLatency } from "../modules/recommendations/recommendation-benchmark.js";

function numberFromEnv(name: string, fallback: number) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

const result = await benchmarkRecommendationLatency({
  offers: numberFromEnv("BENCHMARK_OFFERS", 500),
  iterations: numberFromEnv("BENCHMARK_ITERATIONS", 30),
  candidateFetchDelayMs: numberFromEnv("BENCHMARK_FETCH_DELAY_MS", 3),
});

console.log(JSON.stringify(result, null, 2));
