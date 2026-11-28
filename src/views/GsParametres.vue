<script lang="ts" setup>
import useAuth from "../store/useAuth.ts";
import useExercices from "../store/useExercices.ts";
import useInterventions from "../store/useInterventions.ts";
import useStore from "../store/useStore.ts";
import { useTheme } from "../hooks/useTheme.ts";
import { useAppUpdate } from "../hooks/useAppUpdate.ts";
import { useNotify } from "../tools/useToast.ts";
import {
  IonButtons,
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonBackButton,
  IonPage,
  IonTitle,
  IonToolbar,
  IonLabel,
  IonList,
  IonItem,
  IonIcon,
  IonSelect,
  IonSelectOption,
  loadingController,
  alertController,
  type SelectCustomEvent,
} from "@ionic/vue";
import { personOutline, flame, contrastOutline } from "ionicons/icons";
import { useRouter } from "vue-router";
import { computed } from "vue";

const { switchTheme, activeTheme } = useTheme();
const { currentVersion, loadCurrentVersion } = useAppUpdate();
loadCurrentVersion();
const router = useRouter();
const notify = useNotify();

const { state, activeSisKey, logout, selectSis } = useAuth();

const sisOptions = computed(() => state.data.sis.map((key) => ({ key, label: key })));

// Saisies pas encore envoyées au serveur : exercices en cours ou validés, et toute
// intervention (le store ne contient que des interventions saisies localement).
const hasUnsyncedData = () =>
  useExercices().state.value.some((e) => e.localStatus != "empty") ||
  useInterventions().state.value.length > 0;

const confirmDataLoss = async (message: string): Promise<boolean> => {
  const confirm = await alertController.create({
    header: "Perte de données",
    message,
    buttons: [
      { text: "Non", role: "cancel" },
      { text: "Oui", role: "confirm" },
    ],
  });
  await confirm.present();
  const { role } = await confirm.onDidDismiss();
  return role === "confirm";
};

const wrappedLogout = async () => {
  if (
    hasUnsyncedData() &&
    !(await confirmDataLoss(
      "Attention, des exercices ou interventions ne sont pas synchronisés. Ils seront perdus si vous vous déconnectez. Synchronisez-les d'abord pour les conserver. Se déconnecter quand même ?",
    ))
  ) {
    return;
  }
  logout();
  router.push({ name: "login" });
};

const onSelectSis = async (event: SelectCustomEvent<string>) => {
  const sis = event.detail.value;
  if (sis == activeSisKey.value) {
    return;
  }

  if (
    hasUnsyncedData() &&
    !(await confirmDataLoss(
      "Attention, des exercices ou interventions ne sont pas synchronisés. Ils seront perdus si vous changez de SIS. Synchronisez-les d'abord pour les conserver. Changer de SIS quand même ?",
    ))
  ) {
    // Réafficher le SIS actif dans la liste
    event.target.value = activeSisKey.value;
    return;
  }

  // Vider avant de changer de clé : les données locales appartiennent au SIS quitté et,
  // envoyées avec la Sis-Key du nouveau SIS, seraient écrites dans la mauvaise base.
  await useStore().reset();

  // Switch SIS
  const ok = await selectSis(sis);
  if (!ok) {
    event.target.value = activeSisKey.value;
    notify.error("Impossible de changer de SIS");
    return;
  }

  // Afficher loading
  const loading = await loadingController.create({
    message: "Chargement...",
  });

  await loading.present();

  // Load data
  const store = useStore();
  try {
    await store.syncAll();
  } catch (e: unknown) {
    // Catch Refresh token expired
    if ((e as { status?: number })?.status === 401) {
      notify.error("Vous avez été déconnecté pour cause d'absence prolongée.");
    }
  }

  // Hide loading
  await loading.dismiss();
};
</script>

<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button :default-href="{ name: 'accueil' }" />
        </ion-buttons>
        <ion-title>{{ $route.params.id }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-list lines="none">
        <ion-item v-if="sisOptions.length > 1">
          <ion-icon slot="start" :icon="flame" aria-hidden="true" />
          <ion-select label="Sis" :value="activeSisKey" @ion-change="onSelectSis($event)">
            <ion-select-option v-for="opt in sisOptions" :key="opt.key" :value="opt.key">
              {{ opt.label }}
            </ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item>
          <!-- <ion-avatar slot="start">
            <img v-if="state.data.photo" :src="user.photo" />
          </ion-avatar> -->
          <ion-icon slot="start" :icon="personOutline" aria-hidden="true" />
          <ion-label>
            {{ state.data.pseudo }}
            -
            {{ state.data.email }}
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-icon slot="start" :icon="contrastOutline" aria-hidden="true" />
          <ion-select
            label="Thème"
            :value="activeTheme"
            @ion-change="switchTheme($event.target.value)"
          >
            <ion-select-option key="dark" value="dark"> Sombre </ion-select-option>
            <ion-select-option key="light" value="light"> Clair </ion-select-option>
          </ion-select>
        </ion-item>
        <ion-button expand="full" @click="wrappedLogout"> Déconnexion </ion-button>
      </ion-list>
    </ion-content>

    <ion-footer>
      <div class="ion-padding copyright">
        Version {{ currentVersion ?? "…" }} <br />Application créée par Bastien Wermeille
        <br />support@gestsis.ch
        <br />
        {{ new Date().getFullYear() }} © GestSIS, Tous droits réservés
      </div>
    </ion-footer>
  </ion-page>
</template>

<style scoped>
#container {
  text-align: center;
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}

#container strong {
  font-size: 20px;
  line-height: 26px;
}

#container p {
  font-size: 16px;
  line-height: 22px;
  color: #8c8c8c;
  margin: 0;
}

#container a {
  text-decoration: none;
}
</style>
