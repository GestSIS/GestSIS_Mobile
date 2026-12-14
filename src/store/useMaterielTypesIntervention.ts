import { readonly, type Ref, ref } from "vue";
import useBasicStore from "./useBasicStore.ts";
import type { MaterielTypeIntervention } from "../models/materiel-type-intervention.ts";
import MaterielInterventionService from "../services/MaterielInterventionService.ts";

const state: Ref<MaterielTypeIntervention[]> = ref([]);
const store = useBasicStore(
  state,
  MaterielInterventionService.getMaterielTypes,
  "materiel-types-intervention",
);

export default function useMaterielTypesIntervention() {
  const name = "Matériel";

  return {
    ...store,
    name,
    state: readonly(state),
    permission: "intervention.modification",
  };
}
