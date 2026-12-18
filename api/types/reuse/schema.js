export default {
  $id: 'https://github.com/data-fair/portals/reuse',
  'x-exports': ['types', 'validate'],
  title: 'Reuse',
  type: 'object',
  additionalProperties: false,
  required: ['_id', 'title', 'slug', 'owner', 'createdAt', 'updatedAt', 'config', 'draftConfig', 'portals', 'requestedPortals'],
  properties: {
    _id: {
      type: 'string',
      readOnly: true
    },
    title: { type: 'string' }, // synced from config.title
    slug: {
      type: 'string',
      title: 'Slug',
      readOnly: true
    },
    owner: { $ref: 'https://github.com/data-fair/lib/account' },
    submitter: {
      allOf: [
        { $ref: 'https://github.com/data-fair/lib/account' },
        {
          type: 'object',
          additionalProperties: false,
          required: ['portalId'],
          properties: {
            portalId: {
              type: 'string',
              description: 'The identifier of the portal where the reuse was submitted.'
            }
          }
        }
      ]
    },
    createdAt: { $ref: 'https://github.com/data-fair/portals/partial#/$defs/createdAt' },
    updatedAt: { $ref: 'https://github.com/data-fair/portals/partial#/$defs/updatedAt' },
    config: { $ref: 'https://github.com/data-fair/portals/reuse-config' },
    draftConfig: { $ref: 'https://github.com/data-fair/portals/reuse-config' },
    portals: {
      type: 'array',
      items: { type: 'string' }
    },
    requestedPortals: {
      type: 'array',
      items: { type: 'string' }
    },
    applicationCopy: {
      type: 'object',
      readOnly: true,
      description: 'The copy of the proposed visualisation (config.application) that data-fair keeps in the account of the portal owner.',
      additionalProperties: false,
      required: ['id', 'source'],
      properties: {
        id: { type: 'string' },
        source: { type: 'string' }
      }
    }
  }
}
