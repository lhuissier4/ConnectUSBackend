/** Rang numérique d'une version `vN` (v10 > v9, ce que le tri alphabétique rate). */
export function termsVersionRank(version: string): number {
  return Number(version.slice(1));
}

/** Version la plus récente selon l'ordre numérique, ou `null` si la liste est vide. */
export function latestTermsVersion(versions: string[]): string | null {
  if (versions.length === 0) return null;
  return versions.reduce((latest, version) =>
    termsVersionRank(version) > termsVersionRank(latest) ? version : latest,
  );
}
