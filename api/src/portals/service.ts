import type { Portal, PortalConfig } from '#types/portal/index.ts'
import type { ImageRef } from '#types/image-ref/index.ts'
import type { IngressManagerIngressInfo } from '#types'

import debugModule from 'debug'
import equal from 'fast-deep-equal'
import { type SessionStateAuthenticated, assertAccountRole, assertAdminMode, getAccountRole, httpError } from '@data-fair/lib-express'
// calls only our own services: configured URLs (simple-directory, ingress manager) and the request's own
// origin, which only our ingress routes here — the private instance (lib-node refuses non public
// addresses in the default one, which is for URLs a user can influence)
import { privateAxiosInstance as axios } from '@data-fair/lib-node/axios.js'
import eventsQueue, { type PushEvent } from '@data-fair/lib-node/events-queue.js'
import { defaultTheme, fillTheme } from '@data-fair/lib-common-types/theme/index.js'
import { renderMarkdown } from '@data-fair/portals-shared-markdown'
import { forEachFooterBlock, footerImageRefs, hasKoumoulMention } from '#types/portal-config-footer/walk.ts'
import mongo from '#mongo'
import config from '#config'
import log from '@data-fair/lib-node/log.js'
import { duplicateImage, transferResourceImages } from '../images/service.ts'
import { getFontFamilyAssets } from '../fonts/service.ts'
import { type SyncCredentials, assertCanSyncPortal, subscriptionRequests, syncPath, foreignPortalId, syncErrorStatus } from './operations.ts'

const debug = debugModule('portals')

/** 400 when a page or reuse of `owner` is attached to a portal of another owner (foreignPortalId) */
export const assertOwnerPortals = async (owner: { type: string, id: string }, portalIds: string[]) => {
  if (!portalIds.length) return
  const portals = await mongo.portals.find({ _id: { $in: portalIds } }, { projection: { _id: 1, owner: 1 } }).toArray()
  const foreignId = foreignPortalId(owner, portalIds, portals)
  if (foreignId) throw httpError(400, `portal "${foreignId}" not found among the portals of the owner ${owner.type}:${owner.id}`)
}
const debugSyncPortal = debugModule('sync-portal')

export const getPortalAsAdmin = async (sessionState: SessionStateAuthenticated, id: string) => {
  const portal = await mongo.portals.findOne({ _id: id })
  if (!portal) throw httpError(404, `portal "${id}" not found`)
  assertAccountRole(sessionState, portal.owner, 'admin')
  return portal
}

// Like getPortalAsAdmin but also accepts contrib role and contributorDepartments
// inheritance (a department member with admin/contrib role can read an org-root
// portal whose contributorDepartments includes their department).
// Used for read-only routes — write routes still require getPortalAsAdmin.
export const getPortal = async (sessionState: SessionStateAuthenticated, id: string) => {
  const portal = await mongo.portals.findOne({ _id: id })
  if (!portal) throw httpError(404, `portal "${id}" not found`)

  const directRole = getAccountRole(sessionState, portal.owner)
  if (directRole === 'admin' || directRole === 'contrib') return portal

  if (
    !portal.owner.department &&
    portal.contributorDepartments?.length &&
    sessionState.account.type === portal.owner.type &&
    sessionState.account.id === portal.owner.id &&
    sessionState.account.department &&
    portal.contributorDepartments.includes(sessionState.account.department) &&
    (sessionState.accountRole === 'admin' || sessionState.accountRole === 'contrib')
  ) return portal

  throw httpError(403, 'requires admin, contrib role(s)')
}

// who triggers a sync of a portal to the other services, and with which credentials
export type SyncCaller = { session: SessionStateAuthenticated, headers: SyncCredentials }

export const createPortal = async (portal: Portal, reqOrigin: string, caller: SyncCaller) => {
  debug('createPortal', portal)
  renderPortalConfigMarkdown(portal.config)
  renderPortalConfigMarkdown(portal.draftConfig)
  await syncPortalUpdate(portal, null, reqOrigin, [], caller)
  await mongo.portals.insertOne(portal)
}

export const patchPortal = async (portal: Portal, patch: Partial<Portal>, session: SessionStateAuthenticated, reqOrigin: string, forceSync: SyncPart[], headers: SyncCredentials) => {
  // Change WhiteLabel, isReference or md2Compat by super admin only
  if (patch.whiteLabel !== undefined || patch.isReference !== undefined || patch.md2Compat !== undefined) assertAdminMode(session)

  const whiteLabel = patch.whiteLabel ?? portal.whiteLabel
  if (patch.draftConfig && !whiteLabel && !hasKoumoulMention(patch.draftConfig.footer)) {
    throw httpError(400, 'The footer must show the Koumoul mention: enable the copyright line or add the Koumoul logo in an images block.')
  }

  // Change of ownership - Check permissions, the images follow below
  if (patch.owner) {
    // data-fair can only move a publication site between the root and the departments of its organization
    if (patch.owner.type !== portal.owner.type || patch.owner.id !== portal.owner.id) {
      throw httpError(400, 'the owner of a portal can only change inside its organization')
    }
    assertAccountRole(session, patch.owner, 'admin')
    if (patch.owner.department && !patch.contributorDepartments) patch.contributorDepartments = []
  }

  if (patch.contributorDepartments && patch.contributorDepartments.length && (patch.owner ?? portal.owner).department) {
    throw httpError(400, 'contributorDepartments is only allowed when the portal owner is the organisation root')
  }

  if (patch.owner) await transferResourceImages({ type: 'portal', _id: portal._id }, portal.owner, patch.owner)

  const fullPatch = {
    ...patch,
    updatedAt: new Date().toISOString()
  }
  if (fullPatch.draftConfig) {
    fullPatch.draftConfig.theme = fillTheme(fullPatch.draftConfig.theme, defaultTheme)
    renderPortalConfigMarkdown(fullPatch.draftConfig)
  }
  if (fullPatch.config) {
    renderPortalConfigMarkdown(fullPatch.config)
  }
  const updatedPortal = { ...portal, ...fullPatch }
  // we propagate before storing as it has a greater probability of failing and we prefer a cohesive state
  await syncPortalUpdate(updatedPortal, portal, reqOrigin, forceSync, { session, headers })
  await mongo.portals.updateOne({ _id: portal._id }, { $set: fullPatch })

  return updatedPortal
}

export const deletePortal = async (portal: Portal, reqOrigin: string, caller: SyncCaller) => {
  debug('deletePortal', portal)
  await syncPortalDelete(portal, reqOrigin, caller)
  // Remove portal reference from pages and delete images related to the portal
  await mongo.pages.updateMany(
    {
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      $or: [
        { portals: portal._id },
        { requestedPortals: portal._id }
      ]
    },
    {
      $pull: {
        portals: portal._id,
        requestedPortals: portal._id
      }
    }
  )
  await mongo.images.deleteMany({
    'owner.type': portal.owner.type,
    'owner.id': portal.owner.id,
    'resource.type': 'portal',
    'resource._id': portal._id
  })
  await mongo.portals.deleteOne({ _id: portal._id })
}

export const validatePortalDraft = async (portal: Portal, session: SessionStateAuthenticated, reqOrigin: string, headers: SyncCredentials) => {
  debug('validatePortalDraft', portal)
  const updatedPortal = await patchPortal(portal, { config: portal.draftConfig, title: portal.draftConfig.title }, session, reqOrigin, [], headers)
  await cleanUnusedImages(updatedPortal)
  sendPortalEvent(portal, 'draft-validate', session, getChangesKeys(portal.config, updatedPortal.config))
  return updatedPortal
}

export const cancelPortalDraft = async (portal: Portal, session: SessionStateAuthenticated, reqOrigin: string, headers: SyncCredentials) => {
  debug('cancelPortalDraft', portal)
  const updatedPortal = await patchPortal(portal, { draftConfig: portal.config }, session, reqOrigin, [], headers)
  await cleanUnusedImages(updatedPortal)
  sendPortalEvent(portal, 'draft-discard', session)
  return updatedPortal
}

// the public address of a portal: its own domain once an ingress is configured, its default address otherwise
export const portalUrl = (portal: Pick<Portal, '_id' | 'ingress'>) => portal.ingress?.url || config.portalUrlPattern.replace('{subdomain}', portal._id)

// the back-office links of a page or a reuse, on the site of the request (its data-fair back-office embeds this
// manager): page, its screen, and editPage, its editor, previewed with the theme of its first portal
export const backOfficeLinks = (siteUrl: string, type: 'pages' | 'reuses', resource: { _id: string, portals?: string[] }) => {
  const page = `${siteUrl}/data-fair/${type}/${encodeURIComponent(resource._id)}`
  const portal = type === 'pages' ? resource.portals?.[0] : undefined
  return { page, editPage: `${page}/edit-config` + (portal ? `?portal=${encodeURIComponent(portal)}` : '') }
}

const getPublicationSite = (portal: Portal) => {
  const refType = portal.ingress ? 'slug' : 'id'
  const draftUrl = config.portalUrlPattern.replace('{subdomain}', portal._id + '.draft')
  const url = portalUrl(portal)
  const publicationSite: any = {
    type: 'data-fair-portals',
    id: portal._id,
    title: portal.config.title,
    url,
    draftUrl,
    datasetUrlTemplate: portal.ingress?.datasetUrlTemplate || (url + `/datasets/{${refType}}`),
    applicationUrlTemplate: portal.ingress?.applicationUrlTemplate || (url + `/applications/{${refType}}`)
  }
  if (portal.config && portal.config.authentication === 'required') {
    publicationSite.private = true
  }
  publicationSite.settings = {
    staging: !!portal.staging,
    contributorDepartments: portal.contributorDepartments || [],
    // a portal without authentication has no users to create visualisations
    userVisualisations: {
      ...portal.config.personal?.userVisualisations,
      enabled: !!portal.config.personal?.userVisualisations?.enabled && portal.config.authentication !== 'none'
    }
  }
  return publicationSite
}

const getImageSrc = (imageRef: ImageRef, mobile: boolean) => {
  let id = imageRef._id
  if (mobile && imageRef.mobileAlt) id += '-mobile'
  return `/portal/api/images/${id}`
}

const fontMimeByExt: Record<string, string> = { woff2: 'font/woff2', woff: 'font/woff', otf: 'font/otf', ttf: 'font/ttf' }

// fonts are always fetched in CORS mode, so the preload needs crossorigin too
const fontPreloadLink = (href: string) => {
  const ext = href.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
  const type = fontMimeByExt[ext]
  return { href, as: 'font', ...(type ? { type } : {}), crossorigin: true }
}

const getThemeFontFields = async (owner: Portal['owner'], config: { bodyFontFamily?: string, headingFontFamily?: string }) => {
  const body = config.bodyFontFamily ? await getFontFamilyAssets(owner, config.bodyFontFamily, '400') : undefined
  const heading = config.headingFontFamily ? await getFontFamilyAssets(owner, config.headingFontFamily, '700') : undefined
  // dedupe in case body and heading resolve to the same file (e.g. a shared variable family)
  const preloadUrls = [...new Set([body?.preloadUrl, heading?.preloadUrl].filter((url): url is string => !!url))]
  const preloadLinks = preloadUrls.map(fontPreloadLink)
  return {
    bodyFontFamily: config.bodyFontFamily,
    bodyFontFamilyCss: body?.css,
    headingFontFamily: config.headingFontFamily,
    headingFontFamilyCss: heading?.css,
    preloadLinks: preloadLinks.length ? preloadLinks : undefined
  }
}

const getSDSites = async (portal: Portal) => {
  const sites = [{
    _id: 'data-fair-portals:draft-' + portal._id,
    owner: portal.owner,
    tmp: true,
    host: new URL(config.portalUrlPattern.replace('{subdomain}', portal._id + '.draft')).host,
    title: portal.draftConfig.title + ' (brouillon)',
    theme: {
      ...portal.draftConfig.theme,
      logo: portal.draftConfig.logo && getImageSrc(portal.draftConfig.logo, true),
      ...await getThemeFontFields(portal.owner, portal.draftConfig)
    },
    contact: portal.draftConfig.contactInformations.email
  }]
  sites.push({
    _id: 'data-fair-portals:' + portal._id,
    owner: portal.owner,
    tmp: !portal.ingress,
    host: portal.ingress ? new URL(portal.ingress.url).host : new URL(config.portalUrlPattern.replace('{subdomain}', portal._id)).host,
    title: portal.config.title,
    theme: {
      ...portal.config.theme,
      logo: portal.config.logo && getImageSrc(portal.config.logo, true),
      ...await getThemeFontFields(portal.owner, portal.config)
    },
    contact: portal.config.contactInformations.email
  })
  return sites
}

const getIngressInfos = (portal: Portal) => {
  const ingressInfos: IngressManagerIngressInfo[] = [{
    url: config.portalUrlPattern.replace('{subdomain}', portal._id + '.draft'),
    owner: portal.owner,
    _id: portal._id + '--draft',
    blockedIps: portal.ingress?.blockedIps,
    redirects: portal.ingress?.redirects,
    rewrites: portal.ingress?.rewrites,
  }]
  if (portal.ingress) {
    // with the "manual" controller the production ingress is managed by hand,
    // so it is not delegated to portals-ingress-manager (only the draft above is)
    if (portal.ingress.controller !== 'manual') {
      ingressInfos.push({
        url: portal.ingress.url,
        owner: portal.owner,
        _id: portal._id,
        controller: portal.ingress.controller,
        redirects: portal.ingress.redirects,
        rewrites: portal.ingress.rewrites,
        blockedIps: portal.ingress.blockedIps,
        customCert: portal.ingress.customerCert
      })
    }
  } else {
    ingressInfos.push({
      url: config.portalUrlPattern.replace('{subdomain}', portal._id),
      owner: portal.owner,
      _id: portal._id
    })
  }
  return ingressInfos
}

const postSDSites = async (sdSites: Awaited<ReturnType<typeof getSDSites>>) => {
  for (const site of sdSites) {
    debugSyncPortal('sync to SD', site)
    try {
      await axios.post(
        `${config.privateDirectoryUrl}/api/sites`,
        site,
        { params: { key: config.secretKeys.sites } }
      )
    } catch (err: any) {
      formatSyncError('simple-directory', err)
    }
  }
}

// the font faces are baked in the theme of the simple-directory sites, a change of a font asset
// is not seen by syncPortalUpdate (both sides of its comparison read the current assets)
export const syncPortalsUsingFonts = async (owner: { type: string, id: string }, familyNames: string[]) => {
  const portals = await mongo.portals.find({
    'owner.type': owner.type,
    'owner.id': owner.id,
    $or: ['config', 'draftConfig'].flatMap(c => ['bodyFontFamily', 'headingFontFamily'].map(f => ({ [`${c}.${f}`]: { $in: familyNames } })))
  }).toArray()
  for (const portal of portals) {
    try {
      await postSDSites(await getSDSites(portal))
    } catch (err) {
      log.warn('failed to sync the theme of a portal after a font change', { code: 'sync-portal-font', err, portalId: portal._id })
    }
  }
}

type SyncPart = 'ingress' | 'sd' | 'df'

const formatSyncError = (service: string, err: any) => {
  // lib-node's axios rejects with the response fields copied on the error
  const status = err.status ?? err.response?.status
  const data = err.data ?? err.response?.data
  const message = (typeof data === 'string' && data) || data?.message || data?.msg || err.message
  throw httpError(syncErrorStatus(status), `${service} error${status ? ` (${status})` : ''}: ${message}`)
}

const publicationSitesPath = (portal: Portal) => {
  const ownerId = portal.owner.department ? encodeURIComponent(`${portal.owner.id}:${portal.owner.department}`) : portal.owner.id
  return `/api/v1/settings/${portal.owner.type}/${ownerId}/publication-sites`
}

// the headers of a publication-site write on data-fair's private url, for a scope-restricted session
const dataFairSecretHeaders = () => {
  if (!config.privateDataFairUrl || !config.secretKeys.dataFair) {
    throw httpError(500, 'config.privateDataFairUrl and config.secretKeys.dataFair are required to sync the publication sites of scope-restricted sessions')
  }
  return { 'x-secret-key': config.secretKeys.dataFair }
}

// data-fair does not subscribe a caller it only knows through the secret key, its own credentials do it here
const postPublicationSiteSubscriptions = async (response: { created: boolean, subscriptions?: unknown[] }, reqOrigin: string, headers: SyncCredentials, portal: Portal) => {
  for (const request of subscriptionRequests(response, reqOrigin, headers)) {
    try {
      await axios.post(request.url, request.body, { headers: request.headers })
    } catch (err) {
      log.warn('failed to subscribe to the events of a new publication site', { code: 'subscribe-publication-site', err, portalId: portal._id })
    }
  }
}

// TODO: unify on the secret-key path once every supported data-fair has it
const writePublicationSite = async (method: 'post' | 'put', sitePath: string, body: unknown, reqOrigin: string, caller: SyncCaller, portal: Portal) => {
  if (syncPath(caller.session, caller.headers) === 'cookie') {
    try {
      await axios[method](`${reqOrigin}/data-fair${sitePath}`, body, { headers: { cookie: caller.headers.cookie } })
    } catch (err: any) {
      formatSyncError('data-fair', err)
    }
    return
  }
  const headers = dataFairSecretHeaders()
  let response: { created: boolean, subscriptions?: unknown[] } | undefined
  try {
    response = (await axios[method](`${config.privateDataFairUrl}${sitePath}`, body, { headers })).data
  } catch (err: any) {
    formatSyncError('data-fair', err)
  }
  if (response) await postPublicationSiteSubscriptions(response, reqOrigin, caller.headers, portal)
}

// portals are synced to settings.publicationSites in data-fair and to a dataset containing images
// caller null: a maintenance script, that acts for no user and so cannot sync data-fair
export async function syncPortalUpdate (portal: Portal, previousPortal: Portal | null, reqOrigin: string, forceSync: SyncPart[], caller: SyncCaller | null) {
  debugSyncPortal('sync portal update', portal)
  if (caller) assertCanSyncPortal(caller.session, portal)

  const publicationSite = getPublicationSite(portal)
  const ownerChanged = !!previousPortal && (previousPortal.owner.department ?? null) !== (portal.owner.department ?? null)
  if (!forceSync.includes('df') && !ownerChanged && equal(publicationSite, previousPortal && getPublicationSite(previousPortal))) {
    debugSyncPortal('nothing new to sync to data-fair', publicationSite)
  } else {
    debugSyncPortal('sync to data-fair', publicationSite)
    if (!caller) throw httpError(500, 'the publication site of a portal can only be synced on behalf of a user')
    if (ownerChanged && previousPortal) {
      // a delete + post would unpublish every dataset and application of the portal, the owner change keeps them
      const { type, id, department } = portal.owner
      try {
        await writePublicationSite('put', `${publicationSitesPath(previousPortal)}/data-fair-portals/${portal._id}/owner`, { type, id, department }, reqOrigin, caller, portal)
      } catch (err: any) {
        // no copy of the site in the organization: the post below creates it
        if (err.status !== 404) throw err
      }
    }
    await writePublicationSite('post', publicationSitesPath(portal), publicationSite, reqOrigin, caller, portal)
  }

  const sdSites = await getSDSites(portal)
  if (!forceSync.includes('sd') && equal(sdSites, previousPortal && await getSDSites(previousPortal))) {
    debugSyncPortal('nothing new to sync to SD', sdSites)
  } else {
    await postSDSites(sdSites)
  }

  if (config.privateIngressManagerUrl) {
    const ingressInfos = getIngressInfos(portal)
    if (!forceSync.includes('ingress') && equal(ingressInfos, previousPortal && getIngressInfos(previousPortal))) {
      debugSyncPortal('nothing new to sync to ingress manager', ingressInfos)
    } else {
      debugSyncPortal('sync to ingress manager', ingressInfos)
      try {
        await axios.post(
            `${config.privateIngressManagerUrl}/api/ingress`,
            ingressInfos,
            { headers: { 'x-secret-key': config.secretKeys.ingress } }
        )
      } catch (err: any) {
        formatSyncError('ingress-manager', err)
      }
    }
  }
}

async function syncPortalDelete (portal: Portal, reqOrigin: string, caller: SyncCaller) {
  assertCanSyncPortal(caller.session, portal)
  const sitePath = `${publicationSitesPath(portal)}/data-fair-portals/${portal._id}`
  // TODO: unify on the secret-key path once every supported data-fair has it
  if (syncPath(caller.session, caller.headers) === 'cookie') {
    await axios.delete(`${reqOrigin}/data-fair${sitePath}`, { headers: { cookie: caller.headers.cookie } })
  } else {
    const headers = dataFairSecretHeaders()
    try {
      await axios.delete(`${config.privateDataFairUrl}${sitePath}`, { headers })
    } catch (err: any) {
      formatSyncError('data-fair', err)
    }
  }
  await deletePortalSites(portal)
}

// the part of a portal that lives in other services and needs no user session: the draft site
// in simple-directory and the ingresses (also used by the identity webhook)
export const deletePortalSites = async (portal: Portal) => {
  // the draft site is disposable, but the production site is deliberately kept:
  // it can hold local accounts, SSO providers, etc.
  await axios.delete(
    `${config.privateDirectoryUrl}/api/sites/${encodeURIComponent('data-fair-portals:draft-' + portal._id)}`,
    { params: { key: config.secretKeys.sites } }
  )

  if (config.privateIngressManagerUrl) {
    // ingresses are registered per id by getIngressInfos, the draft one has its own
    for (const ingressId of [portal._id, portal._id + '--draft']) {
      await axios.delete(
        `${config.privateIngressManagerUrl}/api/ingress/${ingressId}`,
        { headers: { 'x-secret-key': config.secretKeys.ingress } }
      )
    }
  }
}

const cleanUnusedImages = async (portal: Portal) => {
  const imagesIds = []
  const imageRefs = [
    ...getPortalConfigImageRefs(portal.config),
    ...getPortalConfigImageRefs(portal.draftConfig)
  ]

  for (const imageRef of imageRefs) {
    if (!imageRef) continue
    imagesIds.push(imageRef._id)
    if (imageRef.mobileAlt) imagesIds.push(imageRef._id + '-mobile')
  }
  const deleteFilter = {
    'owner.type': portal.owner.type,
    'owner.id': portal.owner.id,
    'resource.type': 'portal',
    'resource._id': portal._id,
    _id: { $nin: imagesIds }
  }
  await mongo.images.deleteMany(deleteFilter)
}

const portalTitles = {
  create: (title: string) => ({ en: `The portal ${title} was created`, fr: `Le portail ${title} a été créé` }),
  patch: (title: string) => ({ en: `The portal ${title} was updated`, fr: `Le portail ${title} a été modifié` }),
  delete: (title: string) => ({ en: `The portal ${title} was deleted`, fr: `Le portail ${title} a été supprimé` }),
  'draft-validate': (title: string) => ({ en: `The draft of the portal ${title} was validated`, fr: `Le brouillon du portail ${title} a été validé` }),
  'draft-discard': (title: string) => ({ en: `The draft of the portal ${title} was discarded`, fr: `Le brouillon du portail ${title} a été annulé` })
}

/** Body of a portal event that lists the changed keys of its configuration. */
export const changesBody = (keys: string[]) => ({ en: `Changes: ${keys.join(', ')}`, fr: `Modifications : ${keys.join(', ')}` })

/**
 * Send an event about a portal.
 * @param topicAction The action part of the topic key, it also selects the event title
 * @param body Details of the event
 */
export const sendPortalEvent = (
  portal: Portal,
  topicAction: keyof typeof portalTitles,
  sessionState?: SessionStateAuthenticated,
  body?: PushEvent['body']
) => {
  eventsQueue.pushEvent({
    title: portalTitles[topicAction](portal.title),
    topic: { key: `portals:portal-${topicAction}:${portal._id}` },
    sender: portal.owner,
    resource: {
      type: 'portal',
      id: portal._id,
      title: portal.title,
    },
    body
  }, sessionState)
}

const getChangesKeys = (obj1: Record<string, any>, obj2: Record<string, any>) => {
  const allKeys = new Set([...Object.keys(obj1), ...Object.keys(obj2)])
  const modifiedKeys: string[] = []

  for (const key of allKeys) {
    if (!equal(obj1[key], obj2[key])) modifiedKeys.push(key)
  }

  return changesBody(modifiedKeys)
}

/**
 * Duplicate the configuration from an existing portal.
 * Returns the duplicated config and an event details message.
 * The caller decides merge order with its own defaults and overrides.
 */
export const duplicatePortalConfig = async (
  sessionState: SessionStateAuthenticated,
  sourcePortalId: string,
  newPortalId: string,
  newOwner: Portal['owner']
): Promise<{ config: PortalConfig; eventDetails: PushEvent['body'] }> => {
  const sourcePortal = await mongo.portals.findOne({ _id: sourcePortalId })
  if (!sourcePortal) throw httpError(404, `portal "${sourcePortalId}" not found for duplication`)

  if (!sourcePortal.isReference) assertAccountRole(sessionState, sourcePortal.owner, 'admin')

  const duplicatedConfig = JSON.parse(JSON.stringify(sourcePortal.config)) as PortalConfig

  const imageIdMap = new Map<string, string>()
  const imageRefs = getPortalConfigImageRefs(duplicatedConfig).filter((ref): ref is ImageRef => Boolean(ref))

  await Promise.all(
    imageRefs.map(async (imageRef) => {
      if (!imageIdMap.has(imageRef._id)) {
        const newImageId = await duplicateImage(imageRef._id, 'portal', newPortalId, newOwner)
        imageIdMap.set(imageRef._id, newImageId)
      }
    })
  )

  const rewrite = (imageRef?: ImageRef) => {
    if (imageRef && imageIdMap.has(imageRef._id)) {
      imageRef._id = imageIdMap.get(imageRef._id)!
    }
  }

  rewrite(duplicatedConfig.logo)
  rewrite(duplicatedConfig.logoDark)
  rewrite(duplicatedConfig.favicon)
  rewrite(duplicatedConfig.errorImages?.notFound)
  rewrite(duplicatedConfig.errorImages?.forbidden)
  rewrite(duplicatedConfig.errorImages?.fallback)
  for (const imageRef of footerImageRefs(duplicatedConfig.footer)) rewrite(imageRef)
  rewrite(duplicatedConfig.header.logoPrimary)
  rewrite(duplicatedConfig.header.logoPrimaryMobile)
  rewrite(duplicatedConfig.header.logoSecondary)
  rewrite(duplicatedConfig.navBar.logo)
  rewrite(duplicatedConfig.navBar.logoMobile)
  rewrite(duplicatedConfig.datasets.card.thumbnail?.default)
  if (duplicatedConfig.topics) {
    for (const topic of duplicatedConfig.topics) rewrite(topic.thumbnail)
  }

  const eventDetails = sourcePortal.isReference
    ? { en: `Duplicated from the reference portal "${sourcePortal.title}" (${sourcePortalId})`, fr: `Dupliqué depuis le portail de référence "${sourcePortal.title}" (${sourcePortalId})` }
    : { en: `Duplicated from the portal "${sourcePortal.title}" (${sourcePortalId})`, fr: `Dupliqué depuis le portail "${sourcePortal.title}" (${sourcePortalId})` }

  return { config: duplicatedConfig, eventDetails }
}

/**
 * Collect image references from a portal config.
 */
const getPortalConfigImageRefs = (portalConfig: PortalConfig) => {
  const imageRefs = [
    portalConfig.logo,
    portalConfig.logoDark,
    portalConfig.favicon,
    portalConfig.errorImages?.notFound,
    portalConfig.errorImages?.forbidden,
    portalConfig.errorImages?.fallback,
    portalConfig.header.logoPrimary,
    portalConfig.header.logoPrimaryMobile,
    portalConfig.header.logoSecondary,
    portalConfig.navBar.logo,
    portalConfig.navBar.logoMobile,
    portalConfig.datasets.card.thumbnail?.default,
  ]
  imageRefs.push(...footerImageRefs(portalConfig.footer))

  // List of topics images
  if (portalConfig.topics) {
    for (const topic of portalConfig.topics) {
      imageRefs.push(topic.thumbnail)
    }
  }

  return imageRefs
}

/**
 * Render markdown fields in portal config to HTML
 */
const renderPortalConfigMarkdown = (portalConfig: PortalConfig) => {
  if (portalConfig.contactInformations?.infos) {
    portalConfig.contactInformations.infos_html = renderMarkdown(portalConfig.contactInformations.infos)
  }
  forEachFooterBlock(portalConfig.footer, (block) => {
    if (block.type !== 'text') return
    block.content_html = block.markdown && block.content ? renderMarkdown(block.content) : undefined
  })
}
