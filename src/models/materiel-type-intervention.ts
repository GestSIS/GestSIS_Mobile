// Type de matériel disponible en intervention
export interface MaterielTypeIntervention {
  id: number;
  designation: string;
  a_heures_utilisation: boolean;
}

// Matériel engagé dans une intervention. La désignation est copiée : un type retiré de la liste
// reste lisible dans un brouillon.
export interface MaterielEngage {
  designation: string;
  quantite: number;
  heures_utilisation: number | null; // Total pour tous les éléments
}
