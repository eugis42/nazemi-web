import type { Metadata, Viewport } from 'next'
import React from 'react'

import './styles.css'

import { buildPageMetadata } from '@/lib/metadata'
import { resolveSiteFromCurrentRequest } from '@/lib/frontend'

export async function generateMetadata(): Promise<Metadata> {
  const site = await resolveSiteFromCurrentRequest()
  return {
    ...buildPageMetadata({ root: true, site }),
    // Stop Safari/iOS from rewriting plain phone/email text into <a> before hydrate.
    formatDetection: {
      address: false,
      email: false,
      telephone: false,
    },
  }
}

export async function generateViewport(): Promise<Viewport> {
  const site = await resolveSiteFromCurrentRequest()
  return {
    themeColor: site.primaryColor || undefined,
  }
}

export default function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="cs">
      <head>
        {/* Critical ATF fonts — keep font-display:swap; preload cuts FOUT window. */}
        <link
          as="font"
          crossOrigin="anonymous"
          href="/fonts/Saans-Medium.woff2"
          rel="preload"
          type="font/woff2"
        />
        <link
          as="font"
          crossOrigin="anonymous"
          href="/fonts/InterVariable.woff2"
          rel="preload"
          type="font/woff2"
        />
        {/* Matomo */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
  var _paq = window._paq = window._paq || [];
  /* tracker methods like "setCustomDimension" should be called before "trackPageView" */
  _paq.push(["setCookieDomain", "*.nazemi.cz"]);
  _paq.push(['trackPageView']);
  _paq.push(['enableLinkTracking']);
  (function() {
    var u="https://analytics.nazemi.cz/";
    _paq.push(['setTrackerUrl', u+'matomo.php']);
    _paq.push(['setSiteId', '2']);
    var d=document, g=d.createElement('script'), s=d.getElementsByTagName('script')[0];
    g.async=true; g.src=u+'matomo.js'; s.parentNode.insertBefore(g,s);
  })();
`,
          }}
        />
        {/* End Matomo Code */}
      </head>
      <body>{children}</body>
    </html>
  )
}
