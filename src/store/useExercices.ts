import { type Ref, ref } from "vue";
import useBasicStore, { StoreState } from "./useBasicStore.ts";
import type { Exercice } from "../models/exercice.ts";
import type { PresenceExercice } from "../models/presence-exercice.ts";
import ExerciceService from "../services/ExerciceService.ts";
import { DateTime } from "luxon";
import { v4 as uuidv4 } from "uuid";
import useAuth from "./useAuth.ts";
import { useNotify } from "../tools/useToast.ts";

const state: Ref<Exercice[]> = ref([]);
const store = useBasicStore(state, ExerciceService.getExercices, "exercices");

// Un sapeur est considéré "saisi" dès qu'une présence a été renseignée
// (présent / absent / remplacé / excusé). Sert à ne pas écraser une
// saisie locale lors de la résolution de conflits.
const isPresenceSaisie = (s: PresenceExercice): boolean =>
  Boolean(s.present || s.absent || s.remplace || s.excuse_type_id);

export default function useExercices() {
  const name = "Exercices";

  // Override load to prevent overriding existing exercices
  const sync = async (): Promise<boolean> => {
    store.syncStatus.value = StoreState.Syncing;
    try {
      return await doSync();
    } catch (e) {
      // Never leave the store stuck on "Syncing" when the export/fetch throws.
      store.syncStatus.value = StoreState.NeedSync;
      throw e;
    }
  };

  const doSync = async (): Promise<boolean> => {
    // Wait for cached exercices to finish loading before reading state, so a
    // sync triggered before init() resolves cannot drop in-progress edits.
    await store.ready;

    // Exercice validé directly exported for sync
    // We assume that they are sure of their modifications
    // allSettled : un exercice refusé (imputé ou annulé depuis…) ne bloque ni les autres
    // envois ni la récupération des exercices. Il reste validé, renvoyé à la prochaine synchro.
    const exercices: Exercice[] = state.value.filter((e) => e.localStatus == "validated");
    const exportResults = await Promise.allSettled(
      exercices.map((e) => ExerciceService.updateExercicePresences(e)),
    );
    const failedExportUuids = new Set(
      exercices
        .filter((_, index) => exportResults[index].status === "rejected")
        .map((e) => e.localUuid),
    );

    // Conserver le localUuid d'un exercice déjà connu : une page ouverte pendant la
    // synchronisation continue ainsi d'enregistrer ses saisies sur le bon exercice.
    const localUuids = new Map(state.value.map((e) => [e.id, e.localUuid]));

    // Resolve conflicts to avoid overriding in progress exercices
    const newExercices = (await ExerciceService.getExercices()).map((e): Exercice => ({
      ...e,
      initialSapeurs: e.sapeurs,
      localUuid: localUuids.get(e.id) ?? uuidv4(),
      localStatus: "empty",
    }));

    // Saisies locales à conserver : en cours, ou validées mais refusées par le serveur
    const inProgressExercices = state.value.filter(
      (e) => e.localStatus == "in_progress" || failedExportUuids.has(e.localUuid),
    );
    const indexedInProgressExercices = inProgressExercices.reduce((acc, e) => {
      acc.set(e.id, e);
      return acc;
    }, new Map<number, Exercice>());

    // Check has validate permission
    const { hasPermission } = useAuth();
    const hasValidationPermission = hasPermission("exercice.validation");

    // Annulé (0), imputé (4), ou validé (3) sans droit de validation : plus saisissable
    const isEditable = (e: Exercice) =>
      e.statut != 0 && e.statut != 4 && (e.statut != 3 || hasValidationPermission);

    // Exercices en cours de saisie absents de la liste distante (plus ancien que la
    // période renvoyée) : gardés pour pouvoir encore être validés et envoyés.
    const remoteIds = new Set(newExercices.map((e) => e.id));
    const outOfRangeInProgressExercices = inProgressExercices.filter((e) => !remoteIds.has(e.id));

    // Exercices en cours de saisie devenus non saisissables : saisie perdue, prévenir.
    const lockedInProgressCount = newExercices.filter(
      (e) => indexedInProgressExercices.has(e.id) && !isEditable(e),
    ).length;
    if (lockedInProgressCount > 0) {
      useNotify().error(
        `${lockedInProgressCount} exercice(s) non synchronisé(s) ne sont plus modifiables (annulés, imputés ou validés) : leur saisie locale a été supprimée.`,
      );
    }

    // TODO: Idée, dans une prochaine version afficher les exercices ne pouvant pas être saisie et les marquer en tant que tel
    const conflictResolvedExercices = newExercices.filter(isEditable).map((e) => {
      const conflicting = indexedInProgressExercices.has(e.id);
      if (!conflicting) {
        return e;
      }
      const inProgressExercice = indexedInProgressExercices.get(e.id);

      // Set of ids for comparison
      const inProgressReferenceSapeursIds = new Set(
        inProgressExercice?.initialSapeurs.map((s) => s.sapeur_id),
      );
      const inProgressSapeursIds = new Set(inProgressExercice?.sapeurs.map((s) => s.sapeur_id));
      const remoteSapeursIds = new Set(e?.sapeurs.map((s) => s.sapeur_id));

      const addedSapeurs = e.sapeurs.filter((s) => !inProgressReferenceSapeursIds.has(s.sapeur_id));
      // Si déjà rajouté, update présence avec nouvelles infos si pas saisie autrement ne rien faire
      const addedSapeursToKeep = addedSapeurs.map((s) => {
        if (!inProgressSapeursIds.has(s.sapeur_id)) {
          return s;
        }
        const sapeur = inProgressExercice?.sapeurs.find((e) => e.sapeur_id == s.sapeur_id);
        if (sapeur && isPresenceSaisie(sapeur)) {
          // Sapeur local modifié (présent inclus)
          return sapeur;
        }
        // Sapeur non saisi
        return s;
      });
      // Si pas ajouté, l'ajouter avec les infos saisies

      // Sapeurs modifiés
      const updatedSapeurs = inProgressExercice?.sapeurs.filter(
        (e) => inProgressReferenceSapeursIds.has(e.sapeur_id) && remoteSapeursIds.has(e.sapeur_id),
      );
      const updatedSapeursToKeep =
        updatedSapeurs?.map((s) => {
          // Modifié comparé à la référence ?
          const referenceSapeur = inProgressExercice?.initialSapeurs.find(
            (e) => e.sapeur_id == s.sapeur_id,
          );
          // Si oui alors on récupère la version remote
          if (
            referenceSapeur?.absent != s.absent ||
            referenceSapeur?.excuse_type_id != s.excuse_type_id ||
            referenceSapeur?.remplace != s.remplace ||
            referenceSapeur?.present != s.present
          ) {
            return s;
          }

          // Si non, alors on garde la version locale
          const remoteSapeur = e.sapeurs?.find((e) => e.sapeur_id == s.sapeur_id) || null;
          return remoteSapeur ?? s;
        }) || [];

      // Sapeurs supprimés
      // Si sapeur saisie le garder autrement le supprimer
      const removedSapeurs = inProgressExercice?.sapeurs.filter(
        (s) => !remoteSapeursIds.has(s.sapeur_id),
      );
      const removedSapeursToKeep = removedSapeurs?.filter((s) => isPresenceSaisie(s)) || [];

      e.initialSapeurs = e.sapeurs;
      e.localStatus = inProgressExercice?.localStatus ?? "empty";
      e.sapeurs = [...addedSapeursToKeep, ...updatedSapeursToKeep, ...removedSapeursToKeep];
      return e;
      // Garder la saisie actuelle si saisie sinon récupérer les nouvelles modifs
    });

    // Store loaded exercices
    state.value = [...conflictResolvedExercices, ...outOfRangeInProgressExercices];
    store.lastSync.value = DateTime.now().toSQL() ?? "";
    await store.persist();

    if (failedExportUuids.size > 0) {
      // Réponse du serveur jointe (cause) pour comprendre le refus dans Bugsink
      throw new Error(`${failedExportUuids.size} exercice(s) validé(s) n'ont pas pu être envoyés`, {
        cause: exportResults.find((r) => r.status === "rejected")?.reason,
      });
    }
    store.syncStatus.value = StoreState.Synced;
    return true;
  };

  const updatExercice = (exercice: Exercice, reset = false) => {
    if (!reset) {
      exercice.localStatus = exercice.localStatus == "validated" ? "validated" : "in_progress";
    }
    state.value = state.value.map((e) => (e.localUuid == exercice.localUuid ? exercice : e));
    store.persist();
  };

  return {
    ...store,
    sync,
    name,
    state,
    permission: "exercice.presence",

    // Actions
    updatExercice,
  };
}
