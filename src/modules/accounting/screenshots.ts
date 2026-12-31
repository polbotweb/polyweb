// Galerie de captures d'écran du module accounting (docs/screenshots/accounting/).
// Créé par pnpm module:new : adapter les routes après enregistrement des pages.
export default {
  "module": "accounting",
  "label": "Accounting",
  "stub": true,
  "pages": [
    {
      "id": "index",
      "label": "Liste publique",
      "route": "/fr/accounting",
      "area": "front",
      "profile": "anonymous"
    },
    {
      "id": "pagination",
      "label": "Liste publique, page 2",
      "route": "/fr/accounting?page=2",
      "area": "front",
      "profile": "anonymous"
    },
    {
      "id": "detail",
      "label": "Fiche détaillée",
      "route": "/fr/accounting",
      "area": "front",
      "profile": "anonymous",
      "discover": {
        "from": "/fr/accounting",
        "prefix": "/fr/accounting/",
        "depth": 1
      }
    },
    {
      "id": "org-index",
      "label": "Back-office organisation",
      "route": "/fr/organizations/mairie-annecy/admin/accounting",
      "area": "org-admin",
      "profile": "org-admin"
    },
    {
      "id": "admin-index",
      "label": "Super-Admin",
      "route": "/fr/admin/accounting",
      "area": "super-admin",
      "profile": "super-admin"
    }
  ]
};
