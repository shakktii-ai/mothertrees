export default function manifest() {
  return {
    id: '/',
    name: 'Mother Tree Seed Sourcing - Maharashtra Forest Department',
    short_name: 'Mother Tree MH',
    description:
      'Forest Department Mother Tree, Seed Lot & Nursery Traceability Platform',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f7faf7',
    theme_color: '#1d5e36',
    orientation: 'portrait-primary',
    categories: ['government', 'productivity', 'utilities'],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
    shortcuts: [
      {
        name: 'Tag Mother Tree',
        short_name: 'Tag Tree',
        url: '/trees/capture',
        icons: [{ src: '/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Collection Calendar',
        short_name: 'Calendar',
        url: '/reminders',
        icons: [{ src: '/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Offline Queue',
        short_name: 'Sync',
        url: '/sync',
        icons: [{ src: '/icon-192.png', sizes: '192x192' }],
      },
    ],
  };
}
