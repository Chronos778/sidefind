import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchQuery, compatible, filterApps } from "../lib/search.ts";

const apps = ["library", "streaming", "selfhosted", "bitchord-forks"].flatMap(file =>
  JSON.parse(readFileSync(new URL("../catalog/" + file + ".json", import.meta.url), "utf8")));

test("Mornye matches even when the active platform excludes it", () => {
  for (const term of ["morny", " Mornye ", "MORNYE local"]) {
    const matches = apps.filter(matchQuery(term));
    assert(matches.some(app => app.id === "mornye"));
    assert(!matches.some(app => compatible(app, "Web", "", [])));
  }
  assert(!apps.some(matchQuery("zzzztest")));
  assert(apps.some(matchQuery("ReChord")));
});

test("feature intersections require every selected capability", () => {
  const ratings = ["Song ratings", "Custom layouts"];
  const ids = apps.filter(app => compatible(app, "", "", ratings)).map(app => app.id);
  assert(ids.includes("fooyin"));
  assert(!ids.includes("folkbox"));
  assert(!ids.includes("kew"));
  assert(!ids.includes("mornye"));
  assert(apps.some(app => compatible(app, "Linux", "YouTube Music", ["Written in Rust", "Skins"])));
});

test("platform and source constraints still apply alongside feature tags", () => {
  const app = apps.find(app => app.id === "spotifry");
  assert(compatible(app, "Android", "Local files", []));
  assert(!compatible(app, "Linux", "Local files", []));
  assert(compatible(app, "Linux", "JioSaavn", []));
});

test("per-source platform support is respected for server backends", () => {
  const luma = apps.find(app => app.id === "luma-music");
  assert.ok(luma);
  assert(compatible(luma, "iOS", "Subsonic", []));
  assert(compatible(luma, "iOS", "OpenSubsonic", []));

  const blednify = apps.find(app => app.id === "blednify");
  assert.ok(blednify);
  assert(!compatible(blednify, "Web", "Local files", []));
  assert(compatible(blednify, "Android", "Local files", []));
  for (const platform of ["Web", "Android"]) {
    assert(compatible(blednify, platform, "OpenSubsonic", []));
    assert(compatible(blednify, platform, "Jellyfin", []));
  }
});

test("features and sources must work on at least one common platform", () => {
  const split = {
    ...apps[0], platforms: ["Android", "Web"], sources: ["Local files", "Subsonic"],
    features: ["Skins", "Song ratings"], sourcePlatforms: { "Local files": ["Android"] },
    featurePlatforms: { Skins: ["Web"], "Song ratings": ["Android"] },
  };
  assert(compatible(split, "", "Subsonic", ["Skins"]));
  assert(!compatible(split, "", "Local files", ["Skins"]));
  assert(!compatible(split, "", "", ["Skins", "Song ratings"]));
});

test("Levyra's Spotify-style layout is Android-only", () => {
  const layout = ["Spotify-style layout"];
  const levyra = apps.find(app => app.id === "levyra");
  assert(compatible(levyra, "Android", "", layout));
  assert(!compatible(levyra, "Windows", "", layout));
  assert(!compatible(levyra, "Linux", "", layout));
  const result = filterApps(apps, "Windows", "", layout, "levyra");
  assert.deepEqual(result.matches, []);
  assert.deepEqual(Object.fromEntries(result.platformCounts), { "": 1, Android: 1 });
  assert.deepEqual(filterApps([levyra], "Windows", "", [], "Spotify-style").matches, []);
  assert(!matchQuery("Windows Spotify-style")(levyra));
  assert(matchQuery("Android Spotify-style")(levyra));
});

test("each count predicts switching that option, including All, within the current search", () => {
  const { matches, platformCounts, sourceCounts } = filterApps(apps, "Web", "Local files", [], "blednify");
  assert.deepEqual(matches, []);
  assert.deepEqual(Object.fromEntries(platformCounts), { "": 1, Android: 1 });
  assert.equal(sourceCounts.get(""), 1);
  assert.equal(sourceCounts.get("Jellyfin"), 1);
  assert.equal(sourceCounts.get("Local files") ?? 0, 0);
});

test("unfiltered counts deduplicate apps and keep the supplied shelf and feature filters", () => {
  const shelf = apps.filter(app => ["feishin", "blednify"].includes(app.id));
  const all = filterApps(shelf, "", "", []);
  assert.equal(all.platformCounts.get(""), 2);
  assert.equal(all.sourceCounts.get(""), 2);
  const web = filterApps(shelf, "Web", "", ["Skins"]);
  assert.equal(web.matches.length, 0);
  assert.equal(web.platformCounts.get("Windows"), 1);
  assert.equal(web.sourceCounts.get("") ?? 0, 0);
});

test("each option predicts the matches after switching just that filter", () => {
  const platforms = new Set(["", ...apps.flatMap(app => app.platforms)]);
  const sources = new Set(["", ...apps.flatMap(app => app.sources)]);
  const allFeatures = new Set(apps.flatMap(app => app.features ?? []));
  for (const [platform, source, features, query] of [
    ["Windows", "Local files", ["Song ratings"], ""],
    ["Android", "YouTube Music", ["Skins"], "music"],
    ["", "Jellyfin", [], ""],
  ]) {
    const { matches, platformCounts, sourceCounts, featureCounts } = filterApps(apps, platform, source, features, query);
    for (const option of platforms) {
      assert.equal(platformCounts.get(option) ?? 0, filterApps(apps, option, source, features, query).matches.length, option);
    }
    for (const option of sources) {
      assert.equal(sourceCounts.get(option) ?? 0, filterApps(apps, platform, option, features, query).matches.length, option);
    }
    for (const option of allFeatures) {
      const next = features.includes(option) ? features : [...features, option];
      assert.equal(featureCounts.get(option) ?? 0, filterApps(apps, platform, source, next, query).matches.length, option);
      if (features.includes(option)) assert.equal(featureCounts.get(option) ?? 0, matches.length, option);
    }
  }
});

test("feature counts respect per-platform feature restrictions", () => {
  const levyra = apps.find(app => app.id === "levyra");
  assert.ok(levyra);
  const win = filterApps([levyra], "Windows", "", []);
  assert.equal(win.featureCounts.get("Spotify-style layout") ?? 0, 0);
  const android = filterApps([levyra], "Android", "", []);
  assert.equal(android.featureCounts.get("Spotify-style layout"), 1);
});

test("Android Auto and Apple CarPlay stay scoped to Android and iOS", () => {
  const finamp = apps.find(app => app.id === "finamp");
  assert.ok(finamp);
  assert(compatible(finamp, "Android", "", ["Android Auto"]));
  assert(!compatible(finamp, "iOS", "", ["Android Auto"]));
  assert(compatible(finamp, "iOS", "", ["Apple CarPlay"]));
  assert(!compatible(finamp, "Android", "", ["Apple CarPlay"]));
  assert(!compatible(finamp, "", "", ["Android Auto", "Apple CarPlay"]));
  assert(!compatible(finamp, "Windows", "", ["Android Auto"]));
});
