export default {
  $id: 'https://github.com/data-fair/portals/page-element-basics',
  'x-exports': [],
  $defs: {
    'element-title': {
      type: 'object',
      title: 'TitleElement',
      'x-i18n-title': {
        en: 'Title',
        fr: 'Titre'
      },
      required: ['type', 'titleSize'],
      properties: {
        type: { const: 'title' },
        uuid: { type: 'string', layout: 'none' },
        source: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/content-source' },
        content: {
          title: 'Title text',
          'x-i18n-title': {
            fr: 'Texte du titre'
          },
          type: 'string',
          layout: { if: '(parent.data?.source ?? "manual") === "manual"' }
        },
        dataset: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/source-dataset' },
        application: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/source-application' },
        linkToResource: {
          type: 'boolean',
          title: 'Link to its page on the portal',
          'x-i18n-title': { fr: 'Lien vers sa fiche sur le portail' },
          layout: { if: '(parent.data?.source ?? "manual") !== "manual"' }
        },
        titleSize: {
          title: 'Title size',
          'x-i18n-title': {
            fr: 'Taille du titre'
          },
          type: 'string',
          oneOf: [
            { const: 'h1', title: 'Main title', 'x-i18n-title': { fr: 'Titre principal' } },
            { const: 'h2', title: 'Very large', 'x-i18n-title': { fr: 'Très grand' } },
            { const: 'h3', title: 'Large', 'x-i18n-title': { fr: 'Grand' } },
            { const: 'h4', title: 'Medium', 'x-i18n-title': { fr: 'Moyen' } },
            { const: 'h5', title: 'Small', 'x-i18n-title': { fr: 'Petit' } },
            { const: 'h6', title: 'Very small', 'x-i18n-title': { fr: 'Très petit' } }
          ],
          default: 'h3',
          layout: { cols: { xs: 8 } },
        },
        titleTag: {
          title: 'Heading tag',
          'x-i18n-title': {
            fr: 'Balise'
          },
          description: 'Pick the tag from the structure of the page, not from the size of the text, which is set by "Title size". The heading hierarchy must stay consistent (RGAA criterion 9.1): h1, then h2, then h3, ideally without skipping a level. "Div" gives the text the look of a title without making it one.',
          'x-i18n-description': {
            fr: "Choisissez la balise selon la structure de la page, pas selon la taille du texte, réglée par « Taille du titre ». La hiérarchie des titres doit rester cohérente (critère RGAA 9.1) : h1, puis h2, puis h3, idéalement sans sauter de niveau. « Div » donne au texte l'apparence d'un titre sans en faire un titre."
          },
          type: 'string',
          oneOf: [
            { const: 'h1', title: 'H1' },
            { const: 'h2', title: 'H2' },
            { const: 'h3', title: 'H3' },
            { const: 'h4', title: 'H4' },
            { const: 'h5', title: 'H5' },
            { const: 'h6', title: 'H6' },
            { const: 'div', title: 'Div' }
          ],
          layout: { cols: { xs: 4 } },
        },
        color: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/color' },
        centered: {
          type: 'boolean',
          title: 'Center the title',
          'x-i18n-title': { fr: 'Centrer le titre' },
          layout: { cols: { xs: 6 } }
        },
        bold: {
          type: 'boolean',
          title: 'Bold text',
          'x-i18n-title': { fr: 'Texte en gras' },
          layout: { cols: { xs: 6 } },
        },
        icon: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/icon' },
        line: {
          type: 'object',
          title: 'Line configuration',
          'x-i18n-title': {
            fr: 'Trait',
            en: 'Line'
          },
          layout: 'card',
          properties: {
            position: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/linePosition' },
            color: {
              $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/color',
              title: 'Line color',
              'x-i18n-title': { fr: 'Couleur du trait' },
              layout: {
                slots: {
                  item: { name: 'color-select-item' },
                  selection: { name: 'color-select-selection' }
                },
                props: { background: true }
              }
            },
            growOnHover: {
              type: 'boolean',
              title: 'Grow on hover',
              'x-i18n-title': { fr: 'Grandit au survol' },
              description: 'Only applies when the title has a link.',
              'x-i18n-description': { fr: "S'applique uniquement lorsque le titre porte un lien." },
              layout: { if: "parent.parent?.data?.link && parent.parent?.data?.link?.type !== 'none' && ['none', 'bottom-small'].includes(parent.data?.position)" }
            }
          }
        },
        link: {
          $ref: 'https://github.com/data-fair/portals/common-links#/$defs/simpleLinkItem',
          title: 'Title link',
          'x-i18n-title': { fr: 'Lien', en: 'Link' },
          layout: { comp: 'card', if: '!parent.data?.linkToResource || (parent.data?.source ?? "manual") === "manual"' }
        },
        anchor: {
          type: 'object',
          title: 'Anchor & table of contents',
          'x-i18n-title': { fr: 'Ancre & Sommaire' },
          layout: {
            comp: 'card',
            children: [
              'enabled',
              { if: 'data?.enabled', children: ['inToc'] },
              { if: 'data?.enabled && data?.inToc', children: ['label'] }
            ]
          },
          properties: {
            enabled: {
              type: 'boolean',
              title: 'Enable anchor',
              'x-i18n-title': { fr: "Activer l'ancre" },
              description: 'Lets visitors copy a direct link to this title.',
              'x-i18n-description': { fr: 'Permet de copier un lien direct vers le titre.' },
              layout: 'switch'
            },
            inToc: {
              type: 'boolean',
              title: 'Show in the table of contents',
              'x-i18n-title': { fr: 'Afficher dans le sommaire' },
              description: 'Enabled by default with the anchor. As soon as one title of the page is in the table of contents, it is displayed: a side panel on large screens, or a floating button on mobile and on full-width pages. To have no table of contents, disable this option on every anchored title of the page.',
              'x-i18n-description': { fr: 'Activé par défaut avec l\'ancre. Dès qu\'un seul titre de la page est dans le sommaire, celui-ci s\'affiche : volet latéral sur grand écran, bouton flottant sur mobile et sur les pages pleine largeur. Pour ne pas avoir de sommaire, désactivez cette option sur tous les titres ancrés de la page.' },
              default: true,
              layout: 'switch'
            },
            label: {
              type: 'string',
              title: 'Table of contents label',
              'x-i18n-title': { fr: 'Libellé du sommaire' },
              description: 'Optional shorter label shown in the table of contents instead of the title content.',
              'x-i18n-description': { fr: 'Libellé plus court, optionnel, affiché dans le sommaire à la place du contenu du titre.' }
            },
            _slug: {
              type: 'string',
              readOnly: true,
              layout: 'none'
            }
          }
        }
      }
    },
    'element-text': {
      type: 'object',
      title: 'Text element',
      'x-i18n-title': { fr: 'Texte', en: 'Text' },
      required: ['type'],
      properties: {
        type: { const: 'text' },
        uuid: { type: 'string', layout: 'none' },
        source: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/content-source' },
        content: {
          title: 'Content',
          'x-i18n-title': { fr: 'Contenu' },
          type: 'string',
          layout: { comp: 'markdown', if: '(parent.data?.source ?? "manual") === "manual"' }
        },
        dataset: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/source-dataset' },
        application: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/source-application' },
        sourceField: {
          type: 'string',
          title: 'Text to show',
          'x-i18n-title': { fr: 'Texte à afficher' },
          default: 'description',
          oneOf: [
            { const: 'description', title: 'Description', 'x-i18n-title': { fr: 'Description' } },
            { const: 'summary', title: 'Summary', 'x-i18n-title': { fr: 'Résumé' } }
          ],
          layout: { if: '(parent.data?.source ?? "manual") !== "manual"' }
        },
        textAlign: {
          type: 'string',
          title: 'Text alignment',
          'x-i18n-title': { fr: 'Alignement du texte' },
          description: '**Align your paragraphs to the left**: they will be easier to read.\n\n- **Centered:** keep it for very short texts (one or two lines). Beyond that, each line starts at a different place, which makes reading harder.\n- **Justified:** not recommended for accessibility. Uneven gaps between words make reading harder, especially for people with dyslexia. Justified text does not meet WCAG success criterion 1.4.8 (level AAA).',
          'x-i18n-description': {
            fr: "**Alignez vos paragraphes à gauche** : ils seront plus faciles à lire.\n\n- **Centré :** à réserver aux textes très courts (une ou deux lignes). Au-delà, chaque ligne commence à un endroit différent et la lecture devient plus difficile.\n- **Justifié :** déconseillé pour l'accessibilité. Les espaces irréguliers entre les mots gênent la lecture, notamment pour les personnes dyslexiques. Un texte justifié ne respecte pas le critère WCAG 1.4.8 (niveau AAA)."
          },
          default: 'left',
          oneOf: [
            { const: 'left', title: 'Left', 'x-i18n-title': { fr: 'Gauche' } },
            { const: 'center', title: 'Centered', 'x-i18n-title': { fr: 'Centré' } },
            { const: 'justify', title: 'Justified', 'x-i18n-title': { fr: 'Justifié' } }
          ]
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' },
        _html: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/rendered-html' }
      }
    },
    'element-alert': {
      type: 'object',
      title: 'AlertElement',
      'x-i18n-title': {
        en: 'Accented text / Alert',
        fr: 'Texte accentué / Alerte'
      },
      required: ['type', 'alertType'],
      layout: {
        switch: [
          {
            if: 'data?.alertType === "none"',
            children: [
              'type', 'alertType', 'icon', 'color', 'variant', 'title', 'content', 'closable', 'mb'
            ]
          },
          ['type', 'alertType', 'variant', 'title', 'content', 'closable', 'mb']
        ]
      },
      properties: {
        type: { const: 'alert' },
        uuid: { type: 'string', layout: 'none' },
        alertType: {
          type: 'string',
          title: 'Predefined type',
          'x-i18n-title': { fr: 'Type prédéfini' },
          default: 'info',
          oneOf: [
            { const: 'none', title: 'None', 'x-i18n-title': { fr: 'Aucun' } },
            { const: 'info', title: 'Information' },
            { const: 'success', title: 'Success', 'x-i18n-title': { fr: 'Succès' } },
            { const: 'error', title: 'Error', 'x-i18n-title': { fr: 'Erreur' } },
            { const: 'warning', title: 'Warning', 'x-i18n-title': { fr: 'Avertissement' } }
          ]
        },
        icon: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/icon' },
        color: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/color-full',
          layout: {
            props: { background: true },
            slots: {
              item: { name: 'color-select-item' },
              selection: { name: 'color-select-selection' }
            }
          }
        },
        variant: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/variant',
          default: 'default'
        },
        title: {
          title: 'Title',
          'x-i18n-title': { fr: 'Titre' },
          type: 'string',
        },
        content: {
          title: 'Content',
          'x-i18n-title': { fr: 'Contenu' },
          type: 'string',
          layout: 'markdown'
        },
        closable: {
          type: 'boolean',
          title: 'Show a dismiss button',
          'x-i18n-title': {
            fr: 'Afficher un bouton de fermeture'
          },
          description: 'Visitors can dismiss the alert; the dismissal is saved in their browser so it is not shown to them again.',
          'x-i18n-description': {
            fr: "Les visiteurs peuvent fermer l'alerte; la fermeture est enregistrée dans leur navigateur pour ne pas la réafficher ensuite."
          },
          default: false
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' },
        _html: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/rendered-html' }
      }
    },
    'element-image': {
      type: 'object',
      title: 'ImageElement',
      'x-i18n-title': {
        en: 'Image',
        fr: 'Image'
      },
      required: ['type'],
      layout: {
        children: [
          'type',
          {
            comp: 'card',
            title: 'Image source',
            'x-i18n-title': { fr: "Source de l'image" },
            children: [
              'banner',
              'url',
              { if: '!data?.banner && !data?.url', children: ['image'] },
              { if: 'data?.banner && !data?.url', children: ['wideImage'] }
            ]
          },
          {
            comp: 'card',
            title: 'Appearance',
            'x-i18n-title': { fr: 'Apparence' },
            children: [
              { if: '!data?.banner', children: ['cover'] },
              { if: '!data?.banner && !data?.cover', children: ['alignment'] },
              'height',
              { if: '!data?.banner && !data?.cover', children: ['fitWidth'] }
            ]
          },
          {
            if: '!data?.banner && !data?.cover && data?.fitWidth',
            comp: 'card',
            title: 'Frame',
            'x-i18n-title': { fr: 'Cadre' },
            children: ['border', 'rounded', 'elevation', 'backgroundColor']
          },
          {
            comp: 'card',
            title: 'Text & accessibility',
            'x-i18n-title': { fr: 'Texte & accessibilité' },
            children: [
              'isPresentation',
              { if: '!data?.isPresentation', children: ['title', 'legend'] },
              { if: '!data?.isPresentation && !data?.banner', children: ['zoomable'] },
              'fetchPriority'
            ]
          },
          {
            if: '!data?.isPresentation && !data?.zoomable',
            comp: 'card',
            title: 'Link on click',
            'x-i18n-title': { fr: "Lien au clic sur l'image" },
            children: ['link']
          },
          'mb'
        ]
      },
      properties: {
        type: { const: 'image' },
        uuid: { type: 'string', layout: 'none' },
        banner: {
          type: 'boolean',
          title: 'Full width',
          'x-i18n-title': { fr: 'Pleine largeur' },
          description: 'Display the image edge-to-edge across the page width. **Warning:** if you change this setting after uploading an image, upload the image again.',
          'x-i18n-description': { fr: "Affiche l'image sur toute la largeur de la page, bord à bord. **Attention :** si vous changez ce paramètre après avoir chargé une image, il faut recharger l'image." },
          layout: 'switch'
        },
        isPresentation: {
          type: 'boolean',
          title: 'Decorative image',
          'x-i18n-title': { fr: 'Image de présentation (décorative)' },
          description: 'Decorative images are hidden from screen readers for accessibility, and cannot carry a link.',
          'x-i18n-description': { fr: "Les images de présentation ne sont pas affichées pour les lecteurs d'écran (accessibilité). Dans ce cas, l'image ne peut pas porter de lien." },
          layout: 'switch'
        },
        url: {
          type: 'string',
          title: 'Image URL',
          'x-i18n-title': { fr: 'URL vers une image' },
          description: 'Use this to point to an image hosted on another web server. Leave empty to upload a file below.',
          'x-i18n-description': { fr: 'Utile pour pointer vers une image hébergée sur un autre serveur web. Laissez vide pour téléverser un fichier ci-dessous.' }
        },
        image: {
          type: 'object',
          required: ['_id', 'name', 'mimeType'],
          layout: {
            slots: {
              component: {
                name: 'image-upload',
                props: { width: 2400, label: 'Upload an image', 'x-i18n-label': { fr: 'Chargez une image' } } // max width of v-container
              }
            }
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
        wideImage: {
          type: 'object',
          required: ['_id', 'name', 'mimeType'],
          layout: {
            slots: {
              component: {
                name: 'image-upload',
                props: { width: 2560, label: 'Upload an image', 'x-i18n-label': { fr: 'Chargez une image' } }
              }
            }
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
        cover: {
          type: 'boolean',
          title: 'Crop to fill the space',
          'x-i18n-title': { fr: "Recadrer l'image pour remplir l'espace" },
          description: 'The image is cropped to cover the available space instead of fitting entirely inside it.',
          'x-i18n-description': { fr: "L'image est recadrée pour couvrir l'espace disponible au lieu de s'y inscrire entièrement." },
          layout: 'switch'
        },
        alignment: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/horizontal-alignment',
          description: 'Horizontal alignment when the image is narrower than the container.',
          'x-i18n-description': { fr: "Alignement horizontal quand l'image est plus étroite que le conteneur." }
        },
        fitWidth: {
          type: 'boolean',
          title: 'Fit the available width',
          'x-i18n-title': { fr: 'Adapter à la largeur disponible' },
          description: 'The image is never wider than the available space and keeps its natural ratio; the height becomes a maximum.',
          'x-i18n-description': { fr: "L'image ne dépasse jamais la largeur disponible et garde son ratio naturel ; la hauteur devient une hauteur maximale." },
          layout: 'switch'
        },
        border: {
          type: 'boolean',
          title: 'Show a border',
          'x-i18n-title': { fr: 'Afficher une bordure' },
          layout: 'switch'
        },
        rounded: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/rounded'
        },
        elevation: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/elevation'
        },
        backgroundColor: {
          $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/color-full',
          title: 'Background color',
          'x-i18n-title': { fr: 'Couleur de fond' },
          description: 'Visible behind the transparent parts of the image.',
          'x-i18n-description': { fr: "Visible derrière les parties transparentes de l'image." },
          layout: {
            slots: {
              item: { name: 'color-select-item' },
              selection: { name: 'color-select-selection' }
            },
            props: { background: true }
          }
        },
        height: {
          type: 'integer',
          title: 'Height (px)',
          'x-i18n-title': { fr: 'Hauteur (px)' },
          description: 'Fixed height in pixels, or maximum height when "Fit the available width" is enabled. Leave empty to keep the natural size.',
          'x-i18n-description': { fr: 'Hauteur fixe en pixels, ou hauteur maximale quand « Adapter à la largeur disponible » est activé. Laissez vide pour conserver la taille naturelle.' },
          minimum: 0
        },
        zoomable: {
          type: 'boolean',
          title: 'Zoom on click',
          'x-i18n-title': { fr: 'Zoom au clic' },
          description: 'Visitors can click the image to view it enlarged. Not available when the image has a link.',
          'x-i18n-description': { fr: "Les visiteurs peuvent cliquer sur l'image pour l'agrandir. Indisponible quand l'image porte un lien." },
          layout: 'switch'
        },
        title: {
          type: 'string',
          title: 'Alternative text (accessibility)',
          'x-i18n-title': { fr: 'Texte alternatif (accessibilité)' },
          description: 'Required for accessibility when the image is not decorative; describes the image for screen readers. Give the information the image carries rather than its appearance: on a chart, the message to remember rather than "Chart" (RGAA criteria 1.1 and 1.3).',
          'x-i18n-description': { fr: "Nécessaire pour l'accessibilité si l'image n'est pas décorative ; décrit l'image pour les lecteurs d'écran. Donnez l'information apportée par l'image plutôt que son apparence : sur un graphique, le message à retenir plutôt que « Graphique » (critères RGAA 1.1 et 1.3)." }
        },
        legend: {
          type: 'string',
          title: 'Caption',
          'x-i18n-title': { fr: "Légende de l'image" },
          description: 'Caption displayed in italic below the image.',
          'x-i18n-description': { fr: "Légende affichée en italique sous l'image." }
        },
        link: {
          $ref: 'https://github.com/data-fair/portals/common-links#/$defs/simpleLinkItem'
        },
        fetchPriority: {
          type: 'boolean',
          title: 'High loading priority',
          'x-i18n-title': { fr: 'Priorité de chargement élevée' },
          description: 'Enable for images visible on first render (above the fold), typically the main image at the top of the page, so they load first. Leave off for images further down; enabling it everywhere is counter-productive.',
          'x-i18n-description': { fr: "À activer pour les images visibles dès le premier affichage de la page (au-dessus de la ligne de flottaison), typiquement l'image principale en haut de page, afin qu'elles se chargent en priorité. À laisser désactivé pour les images plus bas ; l'activer partout est contre-productif." },
          layout: 'switch'
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' }
      }
    },
    'element-iframe': {
      type: 'object',
      title: 'IFrame',
      'x-i18n-title': { fr: 'Page web externe (iframe)' },
      required: ['type', 'url'],
      properties: {
        type: { const: 'iframe' },
        uuid: { type: 'string', layout: 'none' },
        title: {
          title: 'Iframe title',
          'x-i18n-title': { fr: "Titre de l'iframe" },
          description: 'Recommended for accessibility.',
          'x-i18n-description': { fr: "Recommandé pour l'accessibilité." },
          type: 'string'
        },
        url: {
          title: 'Iframe URL',
          'x-i18n-title': { fr: "URL de l'iframe" },
          description: 'URL of the web page to display in the iframe.',
          'x-i18n-description': { fr: "URL de la page web à afficher dans l'iframe." },
          type: 'string',
          layout: {
            slots: {
              before: '**Important**: for the iframe integration to work properly, you must add the domain name of the URL in **Portal configuration** → **Access and distribution** → **Iframe integration**.',
              'x-i18n-before': { fr: "**Important** : Pour que l'intégration IFrame fonctionne correctement, vous devez ajouter le nom de domaine de l'URL dans la **Configuration du portail** → **Accès et diffusion** → **Intégration en iframe**." }
            }
          }
        },
        scroll: {
          type: 'boolean',
          title: 'Enable scrolling',
          'x-i18n-title': { fr: 'Activer le scroll' },
          description: 'Allows scrolling within the iframe content',
          'x-i18n-description': { fr: "Permet de scroller dans le contenu de l'iframe" }
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' }
      }
    },
    'element-icon': {
      type: 'object',
      title: 'IconElement',
      'x-i18n-title': {
        en: 'Icon',
        fr: 'Icône'
      },
      required: ['type'],
      properties: {
        type: { const: 'icon' },
        uuid: { type: 'string', layout: 'none' },
        icon: { $ref: 'https://github.com/data-fair/portals/common-defs#/$defs/icon' },
        size: {
          type: 'integer',
          title: 'Size (px)',
          'x-i18n-title': { fr: 'Taille (px)' },
          minimum: 16,
          maximum: 128,
          default: 48,
          layout: {
            comp: 'slider',
            step: 8,
            props: {
              showTicks: 'always',
              thumbLabel: true
            }
          }
        },
        centered: {
          type: 'boolean',
          title: 'Center the icon',
          'x-i18n-title': { fr: "Centrer l'icône" },
          default: false
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' }
      }
    },
    'element-mermaid': {
      type: 'object',
      title: 'MermaidElement',
      'x-i18n-title': {
        en: 'Mermaid diagram (Beta)',
        fr: 'Diagramme Mermaid (Bêta)'
      },
      required: ['type'],
      properties: {
        type: { const: 'mermaid' },
        uuid: { type: 'string', layout: 'none' },
        code: {
          title: 'Mermaid code',
          'x-i18n-title': { fr: 'Code Mermaid' },
          description: 'The diagram source, in the Mermaid syntax (https://mermaid.js.org).',
          'x-i18n-description': { fr: 'La source du diagramme, en syntaxe Mermaid (https://mermaid.js.org).' },
          type: 'string',
          layout: {
            comp: 'textarea',
            props: {
              autoGrow: true,
              rows: 10,
              class: 'text-mono'
            }
          }
        },
        description: {
          title: 'Text alternative',
          'x-i18n-title': { fr: 'Alternative textuelle' },
          description: 'Describes the diagram for screen reader users. Required for accessibility.',
          'x-i18n-description': { fr: "Décrit le diagramme pour les personnes utilisant un lecteur d'écran. Nécessaire pour l'accessibilité." },
          type: 'string',
          layout: {
            comp: 'textarea',
            props: {
              autoGrow: true,
              rows: 2
            }
          }
        },
        centered: {
          type: 'boolean',
          title: 'Center the diagram',
          'x-i18n-title': { fr: 'Centrer le diagramme' },
          default: true
        },
        mb: { $ref: 'https://github.com/data-fair/portals/page-elements-defs#/$defs/margin-bottom' }
      }
    }
  }
}
