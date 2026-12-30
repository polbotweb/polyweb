// Formulaires citoyens de la Mairie d'Annecy.
export default [
  {
    id: "form-annecy-salle",
    siteId: "site-default",
    slug: "reservation-salle-municipale",
    name: "Demande de réservation de salle municipale",
    description: "Formulaire destiné aux associations et habitants des communes déléguées d'Annecy.",
    fields: [
      { name: "org_name", type: "text", label: "Association ou demandeur", required: true, localized: false },
      { name: "district", type: "select", label: "Quartier / Commune déléguée", required: true, localized: false, options: [{"value":"Vieille Ville","label":"Vieille Ville"},{"value":"Annecy-le-Vieux","label":"Annecy-le-Vieux"},{"value":"Cran-Gevrier","label":"Cran-Gevrier"},{"value":"Meythet","label":"Meythet"},{"value":"Pringy","label":"Pringy"},{"value":"Seynod","label":"Seynod"}] },
      { name: "expected_date", type: "date", label: "Date souhaitée", required: true, localized: false },
      { name: "attendees", type: "number", label: "Nombre estimé de participants", required: true, localized: false },
    ],
    settings: { notifyEmails: ["salles@mairie.annecy.example.test"] },
    status: "active",
  },
  {
    id: "form-annecy-voirie",
    siteId: "site-default",
    slug: "signalement-voirie-proprete",
    name: "Signalement voirie & propreté",
    description: "Signalez un incident sur l'espace public (éclairage, piste cyclable, propreté).",
    fields: [
      { name: "location", type: "text", label: "Rue ou place concernée", required: true, localized: false },
      { name: "category", type: "select", label: "Catégorie", required: true, localized: false, options: [{"value":"Éclairage public","label":"Éclairage public"},{"value":"Piste cyclable","label":"Piste cyclable"},{"value":"Propreté","label":"Propreté"},{"value":"Espaces verts","label":"Espaces verts"}] },
      { name: "details", type: "textarea", label: "Description précise", required: true, localized: false },
    ],
    settings: { notifyEmails: ["voirie@mairie.annecy.example.test"] },
    status: "active",
  },
];
