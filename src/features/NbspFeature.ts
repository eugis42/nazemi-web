import { createServerFeature } from '@payloadcms/richtext-lexical'

/** Toolbar / inline: insert U+00A0 (pevná mezera / &nbsp;). */
export const NbspFeature = createServerFeature({
  feature: {
    ClientFeature: '/components/admin/lexical/NbspFeature#NbspFeatureClient',
  },
  key: 'nazemiNbsp',
})
