import { z } from 'zod';

export const actionBaseSchema = z.object({
  dateDebut: z.string()
    .min(1, "La date de début est obligatoire"),
  dateFin: z.string()
    .min(1, "La date de fin est obligatoire"),
  statut: z.string()
    .min(1, "Le statut est obligatoire"),
  // Le plan est généré ensuite depuis « Plans de mitigation »
  codePlan: z.string().optional(),
  codeRisque: z.string()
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
  inscritPta: z.boolean().optional()
});

export const actionSchema = actionBaseSchema.superRefine((data, ctx) => {
  if (data.dateDebut && data.dateFin && new Date(data.dateFin) < new Date(data.dateDebut)) {
    ctx.addIssue({
      code: 'custom',
      path: ['dateFin'],
      message: 'La date de fin doit être supérieure à la date de début'
    });
  }
});
