import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import { sentryVitePlugin } from "@sentry/vite-plugin";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf-8"));

// https://viteplus.dev/guide/ — même outillage que GestSIS_APP (Oxlint, Oxfmt)
export default defineConfig(({ mode }) => {
  // Variables SENTRY_* lues dans .env.[mode] et .env.[mode].local (le token, secret, va dans
  // .env.production.local, non versionné) ; une variable d'environnement définie l'emporte.
  const sentry = loadEnv(mode, process.cwd(), "SENTRY_");

  return {
    fmt: {
      ignorePatterns: ["android/**", "Android/**", "dist/**", ".yarn/**", "LICENSE.md"],
    },
    lint: {
      ignorePatterns: ["android/**", "Android/**", "dist/**", ".yarn/**"],
      plugins: ["oxc", "typescript", "unicorn", "vue"],
      categories: {
        correctness: "warn",
      },
      env: {
        builtin: true,
        browser: true,
      },
      rules: {
        "vue/no-arrow-functions-in-watch": "error",
        "vue/no-async-in-computed-properties": "error",
        "vue/no-computed-properties-in-data": "error",
        "vue/no-deprecated-data-object-declaration": "error",
        "vue/no-deprecated-delete-set": "error",
        "vue/no-deprecated-destroyed-lifecycle": "error",
        "vue/no-deprecated-events-api": "error",
        "vue/no-deprecated-model-definition": "error",
        "vue/no-deprecated-props-default-this": "error",
        "vue/no-deprecated-vue-config-keycodes": "error",
        "vue/no-dupe-keys": "error",
        "vue/no-export-in-script-setup": "error",
        "vue/no-expose-after-await": "error",
        "vue/no-lifecycle-after-await": "error",
        "vue/no-reserved-component-names": "error",
        "vue/no-reserved-keys": "error",
        "vue/no-reserved-props": "error",
        "vue/no-shared-component-data": "error",
        "vue/no-side-effects-in-computed-properties": "error",
        "vue/no-watch-after-await": "error",
        "vue/prefer-import-from-vue": "error",
        "vue/require-prop-type-constructor": "error",
        "vue/require-render-return": "error",
        "vue/require-slots-as-functions": "error",
        "vue/return-in-computed-property": "error",
        "vue/return-in-emits-validator": "error",
        "vue/valid-define-emits": "error",
        "vue/valid-define-options": "error",
        "vue/valid-define-props": "error",
        "vue/valid-next-tick": "error",
        "vue/component-definition-name-casing": "warn",
        "vue/prop-name-casing": "warn",
        "vue/require-default-prop": "warn",
        "vue/require-prop-types": "warn",
        "vue/no-multiple-slot-args": "warn",
        "vue/no-required-prop-with-default": "warn",
        "vite-plus/prefer-vite-plus-imports": "error",
      },
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: "vite-plus",
          specifier: "vite-plus/oxlint-plugin",
        },
      ],
    },
    build: {
      // Uniquement quand elles sont envoyées à Bugsink (puis supprimées) ; "hidden" : pas de
      // référence dans les bundles
      sourcemap: sentry.SENTRY_AUTH_TOKEN ? "hidden" : false,
    },
    plugins: [
      vue(),
      sentryVitePlugin({
        org: sentry.SENTRY_ORG,
        project: sentry.SENTRY_PROJECT,
        authToken: sentry.SENTRY_AUTH_TOKEN,
        url: sentry.SENTRY_URL,
        // Télémétrie envoyée à sentry.io, pas à Bugsink : appel réseau inutile à chaque build.
        telemetry: false,
        release: {
          name: pkg.version,
          create: false,
          finalize: false,
          setCommits: false,
        },
        // Sans token (build local ou CI) : pas d'envoi des sourcemaps, sans faire échouer le build.
        disable: !sentry.SENTRY_AUTH_TOKEN,
        sourcemaps: {
          // Les sourcemaps ne doivent pas finir dans l'APK
          filesToDeleteAfterUpload: ["./dist/**/*.map"],
        },
      }),
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  };
});
