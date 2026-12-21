/** Name the band of a score between 0 and 100. */
export function grade(score: number): "high" | "low" {
  return score >= 50 ? "high" : "low";
}
