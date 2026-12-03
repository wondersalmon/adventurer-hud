import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";

import { listFiles } from "./files.mjs";
import { releaseAssetUrls } from "./release-channel.mjs";
import { verifyReleaseDocumentation } from "./release-documentation.mjs";
import {
  collectReleaseFiles,
  readReleaseDocuments
} from "./release-package.mjs";
import {
  readLocalizationCatalogs,
  localeForLanguage
} from "./localization.mjs";
import { HUD_LANGUAGE_NAMES } from "../scripts/settings-schema.js";

const root = process.cwd();
const readJson = async file =>
  JSON.parse(await readFile(path.join(root, file), "utf8"));

const manifest = await readJson("module.json");
const packageJson = await readJson("package.json");
const catalogs = await readLocalizationCatalogs(manifest);
assert.deepEqual(
  manifest.languages,
  Object.entries(HUD_LANGUAGE_NAMES).map(([lang, name]) => ({
    lang,
    name,
    path: `lang/${lang}.json`
  }))
);
const english = localeForLanguage(catalogs, "en");
const keys = Object.keys(english).sort();
const placeholders = value =>
  [...value.matchAll(/\{([^{}]+)\}/g)].map(([, name]) => name).sort();
assert.ok(keys.length, "Empty English catalog");
for (const { lang, translations } of catalogs) {
  assert.deepEqual(
    Object.keys(translations).sort(),
    keys,
    `${lang}: localization keys differ`
  );
  for (const [key, value] of Object.entries(translations)) {
    assert.equal(typeof value, "string", `${lang}: ${key} must be a string`);
    assert.ok(value.trim(), `${lang}: ${key} must not be empty`);
    assert.deepEqual(
      placeholders(value),
      placeholders(english[key]),
      `${lang}: ${key} placeholders differ`
    );
    const parts = key.split(".");
    for (let index = 1; index < parts.length; index++) {
      const parent = parts.slice(0, index).join(".");
      assert.ok(
        !Object.hasOwn(translations, parent),
        `${lang}: localization key is also a parent: ${parent}`
      );
    }
  }
}

assert.equal(manifest.id, "adventurer-hud");
assert.equal(manifest.type, "module");
assert.equal(manifest.version, packageJson.version);
assert.equal(manifest.url, "https://github.com/wondersalmon/adventurer-hud");
const releaseUrls = releaseAssetUrls(manifest.url, packageJson.version);
assert.equal(manifest.manifest, releaseUrls.manifest);
assert.equal(manifest.download, releaseUrls.download);
for (const key of ["readme", "changelog", "bugs", "license"])
  assert.ok(manifest[key], `Missing manifest ${key}`);
assert.deepEqual(manifest.styles, [
  "styles/dialogs.css",
  "styles/adventurer-hud.css",
  "styles/combat.css",
  "styles/companions.css",
  "styles/shared.css",
  "styles/death.css",
  "styles/responsive.css"
]);
assert.equal(
  manifest.relationships.systems.find(system => system.id === "dnd5e")
    .compatibility.minimum,
  "5.3.0"
);
assert.deepEqual(
  manifest.relationships.systems.map(system => system.id),
  ["dnd5e"]
);
assert.ok(manifest.media?.length, "Missing manifest media");
const mediaPrefix =
  "https://raw.githubusercontent.com/wondersalmon/adventurer-hud/main/";
for (const media of manifest.media) {
  assert.ok(media.type && media.url);
  for (const url of [media.url, media.thumbnail].filter(Boolean)) {
    assert.ok(url.startsWith(mediaPrefix));
    await access(path.join(root, url.slice(mediaPrefix.length)));
  }
}
assert.equal(manifest.compatibility.minimum, "14");
assert.ok(manifest.esmodules.includes("scripts/adventurer-hud.js"));
assert.ok(manifest.styles.includes("styles/adventurer-hud.css"));

for (const file of [
  ...manifest.esmodules,
  ...manifest.styles,
  "templates/rolls-hud.hbs"
]) {
  await access(path.join(root, file));
}

const KEY_PREFIX = "ADVENTURER_HUD.";
const sourceFiles = [
  ...(await listFiles(
    path.join(root, "scripts"),
    file => path.extname(file) === ".js"
  )),
  ...(await listFiles(
    path.join(root, "templates"),
    file => path.extname(file) === ".hbs"
  ))
];
const sources = await Promise.all(
  sourceFiles.map(file => readFile(file, "utf8"))
);

// Keys assembled at runtime. Template literals such as `Settings.${key}.Name`
// (also `Keybindings.${name}.Name`) are detected automatically; list here only
// keys built some other way (concatenation, lookup tables). Patterns are
// matched against the key without the ADVENTURER_HUD. prefix.
const EXPLICIT_DYNAMIC_KEY_PATTERNS = [];

const referencedKeys = new Set();
const dynamicPatterns = [...EXPLICIT_DYNAMIC_KEY_PATTERNS];
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const allSource = sources.join("\n");
for (const source of sources) {
  for (const match of source.matchAll(/\btf?\("([^"]+)"/g))
    referencedKeys.add(`${KEY_PREFIX}${match[1]}`);
  for (const match of source.matchAll(/\{\{\s*localize\s+"([^"]+)"/g))
    referencedKeys.add(match[1]);
}
// `Settings.${key}.Name` becomes /^Settings\.[^.]*\.Name$/. Scanning raw text
// (not parsed string literals) also finds keys inside nested templates.
for (const match of allSource.matchAll(
  /(?<![\w.$-])[A-Za-z][\w-]*(?:\.[\w-]+|\.?\$\{[^}]*\}[\w-]*)*\.?\$\{[^}]*\}[\w-]*(?:\.[\w-]+)*/g
)) {
  const text = match[0].startsWith(KEY_PREFIX)
    ? match[0].slice(KEY_PREFIX.length)
    : match[0];
  if (!/^[A-Za-z][\w-]*\./.test(text)) continue;
  dynamicPatterns.push(
    new RegExp(
      `^${text
        .split(/\$\{[^}]*\}/)
        .map(escapeRegExp)
        .join("[^.]*")}$`
    )
  );
}
// "Prefix." + variable
for (const match of allSource.matchAll(/["']([A-Za-z][\w.-]*\.)["']\s*\+/g))
  dynamicPatterns.push(new RegExp(`^${escapeRegExp(match[1])}.+$`));

// A key counts as used when its text appears as a whole key anywhere in the
// scanned sources (quoted, conditional or passed through helpers).
const staticallyUsed = short =>
  new RegExp(`(?<![\\w.$-])${escapeRegExp(short)}(?![\\w-]|\\.[\\w$])`).test(
    allSource
  );

// A key with no static or dynamic reference is only reported.
const unusedKeys = keys.filter(key => {
  const short = key.startsWith(KEY_PREFIX) ? key.slice(KEY_PREFIX.length) : key;
  return (
    !referencedKeys.has(key) &&
    !dynamicPatterns.some(pattern => pattern.test(short)) &&
    !staticallyUsed(short) &&
    !staticallyUsed(key)
  );
});
if (unusedKeys.length)
  console.warn(
    `Warning: ${unusedKeys.length} localization key(s) have no static or dynamic reference:\n` +
      unusedKeys.map(key => `  ${key}`).join("\n")
  );

// A key that is used but missing from the English catalog is an error.
const missing = [...referencedKeys].filter(key => !english[key]);
assert.deepEqual(missing, [], `Missing English localization keys: ${missing}`);

const packaged = await collectReleaseFiles(root);
const documents = await readReleaseDocuments(root, packaged);
verifyReleaseDocumentation(new Set(packaged), documents);

console.log("Validation passed.");
