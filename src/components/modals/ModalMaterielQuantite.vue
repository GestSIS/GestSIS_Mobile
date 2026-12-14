<script lang="ts" setup>
import { ref } from "vue";
import {
  IonToolbar,
  IonTitle,
  IonList,
  IonButtons,
  IonHeader,
  IonInput,
  IonContent,
  IonButton,
  IonItem,
  modalController,
} from "@ionic/vue";
import { useNotify } from "../../tools/useToast.ts";

// Se ferme avec { quantite, heures_utilisation }, ou sans données si la saisie est annulée
const {
  designation,
  quantite = 1,
  heures = null,
  saisieHeures = false,
} = defineProps<{
  designation: string;
  quantite?: number;
  heures?: number | null;
  saisieHeures?: boolean;
}>();

// Maximum accepté par l'API : au-delà, l'intervention resterait bloquée en file
const MAX_HEURES = 9999.99;

const notify = useNotify();
const form = ref<{ quantite: string | number; heures: string | number }>({
  quantite,
  heures: heures ?? "",
});

const save = () => {
  const nombre = Number(form.value.quantite);
  if (!Number.isInteger(nombre) || nombre < 1) {
    notify.error("Veuillez entrer une quantité entière, au minimum 1");
    return;
  }

  const total = form.value.heures === "" ? null : Number(form.value.heures);
  if (total !== null && !(total >= 0 && total <= MAX_HEURES)) {
    notify.error("Nombre d'heures invalide");
    return;
  }

  modalController.dismiss({ quantite: nombre, heures_utilisation: total });
};

const dismiss = () => {
  modalController.dismiss();
};
</script>

<template>
  <ion-header>
    <ion-toolbar>
      <ion-title>{{ designation }}</ion-title>

      <ion-buttons slot="primary">
        <ion-button @click="dismiss()"> Annuler </ion-button>
      </ion-buttons>
    </ion-toolbar>
  </ion-header>

  <ion-content class="ion-padding">
    <ion-list no-lines>
      <ion-item>
        <ion-input
          v-model="form.quantite"
          label="Quantité"
          label-placement="stacked"
          type="number"
          min="1"
        />
      </ion-item>

      <ion-item v-if="saisieHeures">
        <ion-input
          v-model="form.heures"
          label="Heures d'utilisation (total)"
          label-placement="stacked"
          type="number"
          min="0"
          step="0.01"
        />
      </ion-item>
    </ion-list>

    <ion-button expand="full" class="ion-margin-top" @click="save"> Valider </ion-button>
  </ion-content>
</template>
