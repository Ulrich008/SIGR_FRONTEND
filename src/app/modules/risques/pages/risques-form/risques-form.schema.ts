import { z } from 'zod';

export const risqueSchema = z.object({
  libelle: z.string()
    .min(1, "Le libellé du risque est obligatoire")
    .max(200, "Le libellé du risque ne doit pas dépasser 200 caractères"),
  dateIdentification: z.string()
    .min(1, "La date d'identification est obligatoire"),
  codeProcessus: z.string({ message: "Le processus est obligatoire" })
    .min(1, "Le processus est obligatoire"),
  finalites: z.array(z.string())
    .min(1, "Sélectionnez au moins une finalité du processus menacée par ce risque"),
  description: z.string()
    .max(5000, "La description ne doit pas dépasser 5000 caractères")
    .optional(),
  codeCategorie: z.string({ message: "La catégorie de risque est obligatoire" })
    .min(1, "La catégorie de risque est obligatoire")
});
