// Formulaires citoyens de la Mairie d'Annecy.
export default [
  {
    id: "form-annecy-salle",
    siteId: "site-mairie-annecy",
    slug: "reservation-salle-municipale",
    name: "Demande de réservation de salle municipale",
    description: "Formulaire destiné aux associations et habitants des communes déléguées d'Annecy.",
    fields: [
      { id: "org_name", type: "text", label: "Association ou demandeur", required: true },
      { id: "district", type: "select", label: "Quartier / Commune déléguée", required: true, options: ["Vieille Ville", "Annecy-le-Vieux", "Cran-Gevrier", "Meythet", "Pringy", "Seynod"] },
      { id: "expected_date", type: "date", label: "Date souhaitée", required: true },
      { id: "attendees", type: "number", label: "Nombre estimé de participants", required: true },
    ],
    settings: { notifyEmail: "salles@mairie.annecy.example.test" },
    status: "published",
  },
  {
    id: "form-annecy-voirie",
    siteId: "site-mairie-annecy",
    slug: "signalement-voirie-proprete",
    name: "Signalement voirie & propreté",
    description: "Signalez un incident sur l'espace public (éclairage, piste cyclable, propreté).",
    fields: [
      { id: "location", type: "text", label: "Rue ou place concernée", required: true },
      { id: "category", type: "select", label: "Catégorie", required: true, options: ["Éclairage public", "Piste cyclable", "Propreté", "Espaces verts"] },
      { id: "details", type: "textarea", label: "Description précise", required: true },
    ],
    settings: { notifyEmail: "voirie@mairie.annecy.example.test" },
    status: "published",
  },
];
