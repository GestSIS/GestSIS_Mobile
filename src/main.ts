import { createApp } from "vue";
import * as Sentry from "@sentry/vue";
import App from "./App.vue";
import router from "./router/index.ts";
import { useAppUpdate } from "./hooks/useAppUpdate.ts";

import { IonicVue } from "@ionic/vue";

/* Core CSS required for Ionic components to work properly */
import "@ionic/vue/css/core.css";
import "@ionic/vue/css/palettes/dark.class.css";

/* Basic CSS for apps built with Ionic */
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Optional CSS utils that can be commented out */
import "@ionic/vue/css/padding.css";
import "@ionic/vue/css/float-elements.css";
import "@ionic/vue/css/text-alignment.css";
import "@ionic/vue/css/text-transformation.css";
import "@ionic/vue/css/flex-utils.css";
import "@ionic/vue/css/display.css";

/* Theme variables */
import "./theme/variables.css";
import "./theme/timeline.scss";

const app = createApp(App).use(IonicVue).use(router);

const startSentry = async () => {
  if (!import.meta.env.VITE_SENTRY_DSN) {
    return;
  }
  // Version installée (versionName / versionCode Android, celle du Play Store)
  const { currentVersion, currentBuild, loadCurrentVersion } = useAppUpdate();
  await loadCurrentVersion();
  Sentry.init({
    app,
    dsn: import.meta.env.VITE_SENTRY_DSN,
    // Dans le navigateur (dev), loadCurrentVersion se rabat sur la version du package.json
    release: currentVersion.value ?? undefined,
    dist: currentBuild.value ?? undefined,
    // Hors ligne (fréquent sur intervention) : les erreurs sont gardées en IndexedDB et
    // envoyées au retour du réseau, au lieu d'être perdues.
    transport: Sentry.makeBrowserOfflineTransport(Sentry.makeFetchTransport),
    // Pas de Release Health côté Bugsink : évite le trafic inutile des sessions.
    integrations: (integrations) =>
      integrations.filter((integration) => integration.name !== "BrowserSession"),
  });
};

// Sentry initialisé avant le montage pour capter les erreurs dès le premier rendu
void Promise.all([router.isReady(), startSentry()]).then(() => {
  app.mount("#app");
});
