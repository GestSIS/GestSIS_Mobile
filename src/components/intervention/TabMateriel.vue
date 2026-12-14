<template>
  <ion-grid>
    <ion-row>
      <ion-col size="8">
        <h1>Matériel consommable et en prêt</h1>
      </ion-col>
      <ion-col size="4">
        <ion-button
          expand="block"
          :disabled="intervention.localStatus == 'validated'"
          @click="addMateriel()"
        >
          <ion-icon slot="start" :icon="add" aria-hidden="true" />Ajouter du matériel
        </ion-button>
      </ion-col>
    </ion-row>
  </ion-grid>

  <ion-list>
    <ion-item v-if="!lignes.length"> Aucun matériel </ion-item>
    <ion-item
      v-for="ligne in lignes"
      :key="ligne.id"
      :disabled="intervention.localStatus == 'validated'"
      @click="editMateriel(ligne)"
    >
      <p>
        <strong>{{ ligne.quantite }}</strong>
        {{ ligne.designation }}
        <template v-if="ligne.heures_utilisation !== null">
          ({{ ligne.heures_utilisation }} h)
        </template>
      </p>
      <ion-button
        slot="end"
        :disabled="intervention.localStatus == 'validated'"
        fill="clear"
        color="dark"
        @click.stop="removeMateriel(ligne)"
      >
        <ion-icon slot="icon-only" :icon="close" aria-label="Supprimer" />
      </ion-button>
    </ion-item>
  </ion-list>
</template>

<script lang="ts" setup>
import { computed } from "vue";
import {
  IonList,
  IonGrid,
  IonCol,
  IonRow,
  IonButton,
  IonItem,
  IonIcon,
  modalController,
  alertController,
} from "@ionic/vue";
import { add, close } from "ionicons/icons";
import useActiveIntervention from "../../store/useActiveIntervention.ts";
import useMaterielTypesIntervention from "../../store/useMaterielTypesIntervention.ts";
import type {
  MaterielEngage,
  MaterielTypeIntervention,
} from "../../models/materiel-type-intervention.ts";
import ModalMaterielVue from "../modals/ModalMateriel.vue";
import ModalMaterielQuantiteVue from "../modals/ModalMaterielQuantite.vue";

interface Ligne extends MaterielEngage {
  id: number;
}

const types = useMaterielTypesIntervention().state;
const interventionModule = useActiveIntervention();
const intervention = interventionModule.state;

const lignes = computed<Ligne[]>(() =>
  Object.entries(intervention.value.materielTypes).map(([id, materiel]) => ({
    ...materiel,
    id: parseInt(id),
  })),
);

/** Renvoie la saisie, ou undefined si elle est annulée */
const askQuantite = async (componentProps: {
  designation: string;
  quantite?: number;
  heures?: number | null;
  saisieHeures: boolean;
}): Promise<Omit<MaterielEngage, "designation"> | undefined> => {
  const modal = await modalController.create({
    component: ModalMaterielQuantiteVue,
    componentProps,
  });
  await modal.present();
  return (await modal.onDidDismiss()).data;
};

const removeMateriel = async (ligne: Ligne) => {
  const confirm = await alertController.create({
    header: "Supprimer matériel",
    message: "Êtes-vous sûr de vouloir supprimer le matériel [" + ligne.designation + "] ?",
    buttons: [
      {
        text: "Non",
      },
      {
        text: "Oui",
        handler: () => {
          interventionModule.removeMaterielType(ligne.id);
        },
      },
    ],
  });
  await confirm.present();
};

const addMateriel = async () => {
  const modalSelectMateriel = await modalController.create({
    component: ModalMaterielVue,
  });

  await modalSelectMateriel.present();
  const type: MaterielTypeIntervention | null =
    (await modalSelectMateriel.onDidDismiss()).data ?? null;
  if (!type) {
    return;
  }

  const ajout = await askQuantite({
    designation: type.designation,
    saisieHeures: type.a_heures_utilisation,
  });
  if (!ajout) {
    return;
  }

  // Déjà présent dans l'intervention : les quantités et les heures s'additionnent
  const precedent: MaterielEngage | undefined = intervention.value.materielTypes[type.id];
  const heures = [precedent?.heures_utilisation, ajout.heures_utilisation].filter((h) => h != null);
  interventionModule.updateMaterielType(type.id, {
    designation: type.designation,
    quantite: (precedent?.quantite ?? 0) + ajout.quantite,
    heures_utilisation: heures.length ? heures.reduce((total, h) => total + h, 0) : null,
  });
};

const editMateriel = async (ligne: Ligne) => {
  const saisie = await askQuantite({
    designation: ligne.designation,
    quantite: ligne.quantite,
    heures: ligne.heures_utilisation,
    // Les heures déjà saisies restent modifiables si le type ne les demande plus
    saisieHeures:
      ligne.heures_utilisation !== null ||
      !!types.value.find((t) => t.id == ligne.id)?.a_heures_utilisation,
  });
  if (!saisie) {
    return;
  }

  interventionModule.updateMaterielType(ligne.id, { designation: ligne.designation, ...saisie });
};
</script>
