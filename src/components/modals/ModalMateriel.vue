<script lang="ts" setup>
import { computed, ref } from "vue";
import {
  IonToolbar,
  IonTitle,
  IonSearchbar,
  IonButtons,
  IonHeader,
  IonList,
  IonContent,
  IonButton,
  IonItem,
  modalController,
  type SearchbarCustomEvent,
} from "@ionic/vue";
import useMaterielTypesIntervention from "../../store/useMaterielTypesIntervention.ts";
import type { MaterielTypeIntervention } from "../../models/materiel-type-intervention.ts";

const query = ref("");
const materielModule = useMaterielTypesIntervention();
const filteredMateriel = computed(() => {
  const needle = query.value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return materielModule.state.value.filter(
    (m) =>
      m.designation
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .indexOf(needle) > -1,
  );
});

const search = (event: SearchbarCustomEvent) => {
  query.value = event.detail.value?.toLowerCase() ?? "";
};

const dismiss = () => {
  modalController.dismiss(null);
};
const selectMateriel = (materiel: MaterielTypeIntervention) => {
  modalController.dismiss(materiel);
};
</script>

<template>
  <ion-header>
    <ion-toolbar>
      <ion-title>Sélection du matériel</ion-title>

      <ion-buttons slot="primary">
        <ion-button @click="dismiss()"> Annuler </ion-button>
      </ion-buttons>
    </ion-toolbar>
  </ion-header>

  <ion-content class="ion-padding">
    <ion-searchbar placeholder="Rechercher..." @ion-input="search($event)" />

    <ion-list>
      <!-- Liste pas encore téléchargée, par exemple juste après une mise à jour de l'app -->
      <ion-item v-if="!materielModule.state.value.length">
        Aucun matériel disponible, veuillez synchroniser l'application.
      </ion-item>
      <ion-item
        v-for="materiel of filteredMateriel"
        :key="materiel.id"
        button
        @click="selectMateriel(materiel)"
      >
        {{ materiel.designation }}
      </ion-item>
    </ion-list>
  </ion-content>
</template>

<style></style>
