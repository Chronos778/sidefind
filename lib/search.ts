import type { Listing } from "./catalog";

export const normalize = (value: string) => value.trim().toLowerCase();

function textMatcher(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (app: Listing) => {
    if (!terms.length) return true;
    const text = normalize([app.name, app.summary, app.forkOf?.name ?? "", ...app.categories,
      ...app.sources, ...app.platforms, ...(app.features ?? [])].join(" "));
    return terms.every(term => text.includes(term));
  };
}

function onDevice(app: Listing, device: string) {
  return {
    ...app,
    platforms: [device],
    sources: app.sources.filter(s => app.sourcePlatforms?.[s]?.includes(device) ?? true),
    features: app.features?.filter(f => app.featurePlatforms?.[f]?.includes(device) ?? true),
  };
}

// A single platform must support the entire combination, even for "All platforms".
function variants(app: Listing) {
  return app.sourcePlatforms || app.featurePlatforms
    ? app.platforms.map(device => onDevice(app, device))
    : [app];
}

export function matchQuery(query: string) {
  const matchesText = textMatcher(query);
  return (app: Listing) => variants(app).some(matchesText);
}

function supports(eligible: Listing[], platform: string, source: string) {
  return eligible.some(v => (!platform || v.platforms.includes(platform)) && (!source || v.sources.includes(source)));
}

function withFeatures(app: Listing, features: string[]) {
  return variants(app).filter(v => features.every(f => v.features?.includes(f)));
}

export function compatible(app: Listing, platform: string, source: string, features: string[]) {
  return supports(withFeatures(app, features), platform, source);
}

// The caller scopes the list to the current directory, saved shelf and category.
// Each menu predicts the result of changing only that menu, including its All option.
export function filterApps(apps: Listing[], platform: string, source: string, features: string[], query = "") {
  const matchesText = textMatcher(query);
  const matches: Listing[] = [];
  const platformCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  const featureCounts = new Map<string, number>();
  const count = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);

  for (const app of apps) {
    const textVariants = variants(app).filter(matchesText);
    if (!textVariants.length) continue;
    const eligible = textVariants.filter(v => features.every(f => v.features?.includes(f)));
    if (!eligible.length) continue;
    if (supports(eligible, platform, source)) {
      matches.push(app);
      const matchingFeatures = new Set<string>();
      for (const variant of eligible) {
        if ((!platform || variant.platforms.includes(platform)) && (!source || variant.sources.includes(source))) {
          for (const feature of variant.features ?? []) matchingFeatures.add(feature);
        }
      }
      for (const feature of matchingFeatures) count(featureCounts, feature);
    }
    for (const key of ["", ...app.platforms]) {
      if (supports(eligible, key, source)) count(platformCounts, key);
    }
    for (const key of ["", ...app.sources]) {
      if (supports(eligible, platform, key)) count(sourceCounts, key);
    }
  }
  return { matches, platformCounts, sourceCounts, featureCounts };
}
