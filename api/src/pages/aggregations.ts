// the filter of the list each facet stands for: a facet counts the pages of every other filter, never of its own,
// so that the values it offers stay the alternatives to the current choice
const facetFilterKeys: Record<string, string> = {
  types: 'type',
  portals: 'portals',
  requestedPortals: 'requestedPortals',
  groups: 'config.genericMetadata.group._id'
}

const othersMatch = (filters: Record<string, any>, own?: string) => {
  const $match = { ...filters }
  if (own) delete $match[own]
  return Object.keys($match).length ? [{ $match }] : []
}

// read by the dashboard of data-fair (facets.requestedPortals with size=0): changing it needs a coordinated release
export const pageFacets = (query: Record<string, any>, showAll: boolean, allFilters: Record<string, any> = {}) => {
  // the text search narrows every facet, and mongo accepts $text only in the first stage
  const { $text, ...filters } = allFilters
  const aggregationPipeline = [
    {
      $facet: {
        types: [
          {
            $group: {
              _id: '$type',
              count: { $sum: 1 }
            }
          }
        ],
        portals: [
          {
            $unwind: '$portals'
          },
          {
            $group: {
              _id: '$portals',
              count: { $sum: 1 }
            }
          }
        ],
        requestedPortals: [
          {
            $unwind: '$requestedPortals'
          },
          {
            $group: {
              _id: '$requestedPortals',
              count: { $sum: 1 }
            }
          }
        ],
        groups: [
          {
            $group: {
              _id: '$config.genericMetadata.group._id',
              count: { $sum: 1 }
            }
          }
        ]
      }
    },
    {
      $replaceRoot: {
        newRoot: {
          types: {
            $arrayToObject: {
              $map: {
                input: {
                  $filter: {
                    input: '$types',
                    as: 'el',
                    cond: { $and: [{ $ne: ['$$el._id', null] }, { $ne: ['$$el._id', ''] }] }
                  }
                },
                as: 'el',
                in: { k: '$$el._id', v: '$$el.count' }
              }
            }
          },
          portals: {
            $arrayToObject: {
              $map: {
                input: {
                  $filter: {
                    input: '$portals',
                    as: 'el',
                    cond: { $and: [{ $ne: ['$$el._id', null] }, { $ne: ['$$el._id', ''] }] }
                  }
                },
                as: 'el',
                in: { k: '$$el._id', v: '$$el.count' }
              }
            }
          },
          requestedPortals: {
            $arrayToObject: {
              $map: {
                input: {
                  $filter: {
                    input: '$requestedPortals',
                    as: 'el',
                    cond: { $and: [{ $ne: ['$$el._id', null] }, { $ne: ['$$el._id', ''] }] }
                  }
                },
                as: 'el',
                in: { k: '$$el._id', v: '$$el.count' }
              }
            }
          },
          groups: {
            $arrayToObject: {
              $map: {
                input: {
                  $filter: {
                    input: '$groups',
                    as: 'el',
                    cond: { $and: [{ $ne: ['$$el._id', null] }, { $ne: ['$$el._id', ''] }] }
                  }
                },
                as: 'el',
                in: { k: '$$el._id', v: '$$el.count' }
              }
            }
          }
        }
      }
    }
  ] as any[]

  for (const [facet, key] of Object.entries(facetFilterKeys)) {
    aggregationPipeline[0].$facet[facet].unshift(...othersMatch(filters, key))
  }

  if (showAll) {
    aggregationPipeline[0].$facet.owners = [
      ...othersMatch(filters),
      {
        $group: {
          _id: {
            type: '$owner.type',
            id: '$owner.id',
            name: '$owner.name',
            department: { $ifNull: ['$owner.department', null] },
            departmentName: { $ifNull: ['$owner.departmentName', null] }
          },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          count: 1,
          value: {
            type: '$_id.type',
            id: '$_id.id',
            name: '$_id.name',
            department: '$_id.department',
            departmentName: '$_id.departmentName'
          }
        }
      },
      {
        $group: {
          _id: {
            type: '$value.type',
            id: '$value.id',
            name: '$value.name'
          },
          count: { $sum: '$count' },
          departments: {
            $push: {
              department: '$value.department',
              departmentName: '$value.departmentName',
              count: '$count'
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          type: '$_id.type',
          id: '$_id.id',
          name: '$_id.name',
          count: 1,
          departments: {
            $filter: {
              input: '$departments',
              as: 'dept',
              cond: { $ne: ['$$dept.department', null] } // Filter null departments
            }
          }
        }
      }
    ]
    aggregationPipeline[1].$replaceRoot.newRoot.owners = { $ifNull: ['$owners', []] }
  }
  const $match = { ...(showAll ? {} : query), ...($text ? { $text } : {}) }
  if (Object.keys($match).length) aggregationPipeline.unshift({ $match })

  return aggregationPipeline
}
