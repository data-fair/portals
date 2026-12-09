export default {
  $id: 'https://github.com/data-fair/portals/page-config',
  'x-exports': ['types', 'vjsf', 'validate'],
  'x-jstt': { additionalProperties: false },
  // the validate export MUTATES its input: removeAdditional strips the properties that
  // violate additionalProperties, so that configs carrying leftovers of old element type
  // switches can be healed instead of blocking the page editor. The discriminator option
  // is required for this to be safe: without it the properties of the matching branch of
  // the elements oneOf would be removed as additional properties of the other branches.
  'x-ajv': { discriminator: true, removeAdditional: true },
  'x-vjsf': {
    pluginsImports: ['@koumoul/vjsf-markdown'],
    xI18n: true,
    ajvOptions: { discriminator: true }
  },
  'x-vjsf-locales': ['en', 'fr'],
  title: 'PageConfig',
  type: 'object',
  // not unevaluatedProperties: the validators are compiled for draft-07, which ignores it, and an
  // unknown key (an invented toc option...) was stored without a word. The root has no composition,
  // additionalProperties means the same here: refused by the page PATCH and POST, stripped by the
  // healing validate export like the leftovers of elements
  additionalProperties: false,
  layout: {
    title: null,
    children: [{
      title: 'Metadata',
      'x-i18n-title': {
        fr: 'Métadonnées'
      },
      children: ['title', 'description', 'eventMetadata', 'newsMetadata', 'genericMetadata', 'thumbnail', 'showBreadcrumbs', 'fluid']
    }, {
      title: 'Content',
      'x-i18n-title': {
        fr: 'Contenu'
      },
      children: ['elements']
    }]
  },
  required: ['title', 'elements'],
  properties: {
    title: {
      type: 'string',
      title: 'Title',
      'x-i18n-title': {
        fr: 'Titre'
      }
    },
    description: {
      type: 'string',
      title: 'Description',
      'x-i18n-title': {
        fr: 'Description'
      },
      description: "### Tips for writing your description\nThe description helps search engines and social networks present your page. Here are some best practices:\n- **Be concise:** 150-160 characters.  \n- **Clear summary:** describe the main content of the page.  \n- **Unique:** each page should have a description tailored to its content.  \n- **Encourage clicks:** make the description attractive for users.\n\nIt's better to leave the description empty than to provide a poorly written one.\n\nIf no description is provided, search engines will automatically generate a snippet from the page content.",
      'x-i18n-description': {
        fr: "### Quelques conseils pour rédiger votre description\nLa description aide les moteurs de recherche et les réseaux sociaux à présenter votre page. Voici quelques bonnes pratiques :\n- **Soyez concis :** 150-160 caractères.  \n- **Résumé clair :** décrivez le contenu principal de la page.  \n- **Unique :** chaque page doit avoir une description adaptée à son contenu.  \n- **Incitez au clic :** rendez la description attractive pour l'utilisateur.\n\nIl vaut mieux ne pas saisir de description que de saisir une description peu travaillée.\n\nSi aucune description n'est renseignée, les moteurs de recherche généreront automatiquement un extrait du contenu de la page."
      },
      layout: {
        comp: 'textarea',
        props: {
          autoGrow: true,
          counter: true,
          rows: 2
        }
      }
    },
    eventMetadata: {
      type: 'object',
      required: ['slug'],
      default: {},
      layout: { if: 'context.pageType === "event"' },
      properties: {
        slug: { $ref: '#/$defs/slug' },
        startDate: {
          type: 'string',
          format: 'date-time',
          title: 'Start date',
          'x-i18n-title': {
            fr: 'Date de début'
          },
          layout: { cols: { md: 6 } }
        },
        endDate: {
          type: 'string',
          format: 'date-time',
          title: 'End date',
          'x-i18n-title': {
            fr: 'Date de fin'
          },
          layout: { cols: { md: 6 } }
        }
      }
    },
    newsMetadata: {
      type: 'object',
      required: ['slug'],
      default: {},
      layout: { if: 'context.pageType === "news"' },
      properties: {
        slug: { $ref: '#/$defs/slug' },
        date: {
          type: 'string',
          format: 'date-time',
          title: 'Date'
        }
      }
    },
    genericMetadata: {
      type: 'object',
      required: ['slug'],
      default: {},
      layout: { if: 'context.pageType === "generic"' },
      properties: {
        slug: { $ref: '#/$defs/slug' },
        group: {
          type: 'object',
          title: 'Group',
          'x-i18n-title': {
            fr: 'Groupe'
          },
          required: ['_id', 'title', 'slug'],
          layout: {
            getItems: {
              url: '/portals-manager/api/groups?select=_id,title,slug,rootPage',
              itemsResults: 'data.results',
              itemTitle: 'item.title',
              itemKey: 'item._id'
            }
          },
          properties: {
            _id: { type: 'string' },
            title: { type: 'string' },
            slug: { type: 'string' },
            rootPage: { type: 'string' }
          }
        }
      }
    },
    thumbnail: {
      type: 'object',
      title: 'Thumbnail',
      'x-i18n-title': {
        fr: 'Image'
      },
      description: 'Image used for event and news thumbnails. If present, this image will be used for previews on social networks and search engines.',
      'x-i18n-description': {
        fr: "Image utilisée pour les vignettes d'événements et d'actualités. Si présente, cette image sera utilisée pour les aperçus sur les réseaux sociaux et les moteurs de recherche."
      },
      required: ['_id', 'name', 'mimeType'],
      layout: {
        slots: {
          component: {
            name: 'image-upload',
            props: { width: 1280, label: 'Image' }
          }
        },
        cols: { md: 4 }
      },
      properties: {
        _id: {
          type: 'string'
        },
        name: {
          type: 'string'
        },
        mimeType: {
          type: 'string'
        },
        mobileAlt: {
          type: 'boolean'
        }
      }
    },
    showBreadcrumbs: {
      type: 'boolean',
      title: 'Show breadcrumbs',
      'x-i18n-title': {
        fr: "Afficher le fil d'Ariane"
      },
      description: 'Display the breadcrumbs if they are enabled in the portal settings. If set to false, they will never be shown on this page. You can manually add the Breadcrumbs via the page block to position it wherever you want.',
      'x-i18n-description': {
        fr: "Affiche le fil d'Ariane si celui-ci est activé dans la configuration du portail. Si désactivé ici, il ne sera jamais affiché sur cette page. Vous pouvez ajouter manuellement le Fil d'Ariane via le bloc de pages pour le positionner où vous le souhaitez."
      },
      layout: {
        if: 'context.pageType !== "home"', // Always hide on home page
        comp: 'switch',
        cols: { md: 4 }
      },
      default: true,
    },
    fluid: {
      type: 'boolean',
      title: 'Full-width page',
      'x-i18n-title': {
        fr: 'Page pleine largeur'
      },
      description: 'When enabled, the page content uses the full available screen width; otherwise it stays within a fixed width for better readability. If the page has a table of contents (at least one title with "Show in the table of contents" enabled), it then becomes a floating button at the top right instead of a side panel.',
      'x-i18n-description': {
        fr: 'Si activé, le contenu de la page utilise toute la largeur disponible de l\'écran, sinon il reste dans une largeur fixe pour une meilleure lisibilité. Si la page a un sommaire (au moins un titre avec « Afficher dans le sommaire » activé), il devient alors un bouton flottant en haut à droite au lieu d\'un volet latéral.'
      },
      layout: {
        comp: 'switch',
        cols: { md: 4 }
      },
      default: false
    },
    elements: {
      type: 'array',
      layout: {
        slots: { component: 'page-elements' }
      },
      items: {
        $ref: 'https://github.com/data-fair/portals/page-elements#/$defs/element'
      }
    },
    // Table of contents computed by the API from the anchored title elements (in document order).
    _toc: {
      type: 'array',
      readOnly: true,
      layout: 'none',
      items: {
        type: 'object',
        required: ['id', 'title'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          // the dataset or application a sourced title shows: its current title is resolved at render
          source: { type: 'string', enum: ['dataset', 'application'] },
          sourceId: { type: 'string' }
        }
      }
    }
  },
  $defs: {
    slug: {
      type: 'string',
      title: 'Slug',
      // This pattern is only a client-side validation.
      // The actual check is done on the API, which compares the input
      // with the result of slugify and returns an error if they differ.
      pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
      errorMessage: 'Only lowercase letters, digits and dashes are allowed (e.g. my-page).',
      'x-i18n-errorMessage': { fr: 'Uniquement des minuscules, chiffres et tirets (ex. ma-page).' }
    }
  }
}
