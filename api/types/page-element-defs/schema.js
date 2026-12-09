/* eslint-disable no-template-curly-in-string */
export default {
  $id: 'https://github.com/data-fair/portals/page-elements-defs',
  'x-exports': [],
  $defs: {
    'margin-bottom': {
      title: 'Bottom spacing',
      'x-i18n-title': { fr: 'Espacement inférieur' },
      type: 'integer',
      layout: {
        comp: 'slider',
        props: {
          thumbLabel: true,
          showTicks: 'always'
        }
      },
      // the blocks render an absent mb as 4 (`mb ?? 4`): blocks stored before this default was 0 keep their spacing
      default: 0,
      minimum: 0,
      maximum: 16
    },
    'content-source': {
      type: 'string',
      title: 'Content source',
      'x-i18n-title': { fr: 'Source du contenu' },
      description: 'Take the text from a dataset or a visualization: the block always shows its current version.',
      'x-i18n-description': { fr: "Reprend le texte d'un jeu de données ou d'une visualisation : le bloc affiche toujours sa version à jour." },
      default: 'manual',
      oneOf: [
        { const: 'manual', title: 'Typed here', 'x-i18n-title': { fr: 'Saisi ici' } },
        { const: 'dataset', title: 'A dataset', 'x-i18n-title': { fr: 'Un jeu de données' } },
        { const: 'application', title: 'A visualization', 'x-i18n-title': { fr: 'Une visualisation' } }
      ]
    },
    'source-dataset': {
      type: 'object',
      title: 'Dataset',
      'x-i18n-title': { fr: 'Jeu de données' },
      additionalProperties: false,
      required: ['id'],
      layout: {
        if: 'parent.data?.source === "dataset"',
        getItems: {
          url: '/data-fair/api/v1/datasets?mine=true&raw=true&select=id,slug,title&size=20&sort=updatedAt:-1',
          qSearchParam: 'q',
          itemsResults: 'data.results',
          itemTitle: '`${item.title} (${item.id})`',
          itemKey: 'item.id'
        }
      },
      properties: {
        id: { type: 'string' },
        slug: { type: 'string' },
        title: { type: 'string' }
      }
    },
    'source-application': {
      type: 'object',
      title: 'Visualization',
      'x-i18n-title': { fr: 'Visualisation' },
      additionalProperties: false,
      required: ['id'],
      layout: {
        if: 'parent.data?.source === "application"',
        getItems: {
          url: '/data-fair/api/v1/applications?mine=true&select=id,slug,title&size=20&sort=updatedAt:-1',
          qSearchParam: 'q',
          itemsResults: 'data.results',
          itemTitle: '`${item.title} (${item.id})`',
          itemKey: 'item.id'
        }
      },
      properties: {
        id: { type: 'string' },
        slug: { type: 'string' },
        title: { type: 'string' }
      }
    }
  }
}
