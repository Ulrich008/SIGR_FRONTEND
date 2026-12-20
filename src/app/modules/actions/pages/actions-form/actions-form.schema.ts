import { z } from 'zod';

/** Pourcentage entier facultatif (un input number vide vaut '' ou null) */
function tauxFacultatif(nom: string) {
  return z.preprocess(
    v => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number({ message: `${nom} doit être un nombre` })
      .int(`${nom} doit être un nombre entier`)
      .min(0, `${nom} doit être compris entre 0 et 100`)
      .max(100, `${nom} doit être compris entre 0 et 100`)
      .optional()
  );
}

export const actionBaseSchema = z.object({
  dateDebut: z.string()
    .min(1, "La date de début est obligatoire"),
  dateFin: z.string()
    .min(1, "La date de fin est obligatoire"),
  statut: z.string()
    .min(1, "Le statut est obligatoire"),
  // Le plan est généré ensuite depuis « Plans de mitigation »
  codePlan: z.string().optional(),
  codeRisque: z.string({ message: "Le risque associé est obligatoire" })
    .min(1, "Le risque associé est obligatoire"),
  bonnePratique: z.string()
    .min(1, "La bonne pratique inexistante est obligatoire"),
  matriculeResponsable: z.string()
    .min(1, "Le responsable est obligatoire"),
  // Champ facultatif : un input number vide vaut '' ou null
  coutEstimatif: z.preprocess(
    v => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number({ message: "Le coût estimatif doit être un nombre" })
      .min(0, "Le coût estimatif doit être positif")
      .optional()
  ),
  codeBudget: z.string().max(100, "Le code budget ne doit pas dépasser 100 caractères").optional(),
  sourceFinancement: z.string().max(255, "La source de financement ne doit pas dépasser 255 caractères").optional(),
  ligneBudgetaire: z.string().max(255, "La ligne budgétaire ne doit pas dépasser 255 caractères").optional(),
  inscritPta: z.boolean().optional(),
  // Programmation PTAR : taux en %, champs facultatifs
  tauxPrevuT1: tauxFacultatif('Le taux du 1er trimestre'),
  tauxPrevuT2: tauxFacultatif('Le taux du 2e trimestre'),
  tauxPrevuT3: tauxFacultatif('Le taux du 3e trimestre'),
  tauxPrevuT4: tauxFacultatif('Le taux du 4e trimestre'),
  modeExecution: z.string().optional(),
  valeurRealisee: tauxFacultatif('La valeur réalisée'),
  commentaireEcart: z.string().max(1000, 'Le commentaire ne doit pas dépasser 1000 caractères').optional()
});

export const actionSchema = actionBaseSchema.superRefine((data, ctx) => {
  if (data.dateDebut && data.dateFin && new Date(data.dateFin) < new Date(data.dateDebut)) {
    ctx.addIssue({
      code: 'custom',
      path: ['dateFin'],
      message: 'La date de fin doit être supérieure à la date de début'
    });
  }
  const total = [data.tauxPrevuT1, data.tauxPrevuT2, data.tauxPrevuT3, data.tauxPrevuT4]
    .reduce<number>((t, v) => t + (typeof v === 'number' ? v : 0), 0);
  if (total > 100) {
    ctx.addIssue({
      code: 'custom',
      path: ['tauxPrevuT4'],
      message: `La somme des taux prévus ne peut pas dépasser 100 % (actuellement ${total} %)`
    });
  }
});
