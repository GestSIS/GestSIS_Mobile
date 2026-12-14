import Api from "../http/Request.ts";
import type { MaterielTypeIntervention } from "../models/materiel-type-intervention.ts";

export default {
  getMaterielTypes(): Promise<MaterielTypeIntervention[]> {
    return Api.api().get("/materiel-types-intervention");
  },
};
