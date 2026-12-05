const COPY = {
  'en-US': {
    name: 'Shopping List',
    shortName: 'Shopping List',
    description: 'Realtime collaborative shopping lists',
    shortcuts: {
      newList: 'New list',
      archive: 'Archive',
      settings: 'Settings',
    },
  },
  'pt-BR': {
    name: 'Lista de Compras',
    shortName: 'Lista de Compras',
    description: 'Listas de compras colaborativas em tempo real',
    shortcuts: {
      newList: 'Nova lista',
      archive: 'Arquivo',
      settings: 'Configurações',
    },
  },
};

function localeFromCookie(cookieHeader) {
  const match = cookieHeader.match(/(?:^|;\s*)shopping-lists\.locale=([^;]+)/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return '';
  }
}

function prefersPortuguese(acceptLanguage) {
  const first = (acceptLanguage || '').split(',')[0]?.trim().toLowerCase() || '';
  return first.startsWith('pt');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/manifest.webmanifest') {
      return env.ASSETS.fetch(request);
    }

    const cookieHeader = request.headers.get('cookie') || '';
    const cookieLocale = localeFromCookie(cookieHeader);
    const queryLocale = url.searchParams.get('lang') || '';
    const headerLocale = prefersPortuguese(request.headers.get('accept-language'))
      ? 'pt-BR'
      : 'en-US';
    const locale = queryLocale || cookieLocale || headerLocale;
    const copy = locale.toLowerCase().startsWith('pt') ? COPY['pt-BR'] : COPY['en-US'];

    const assetUrl = new URL('/manifest.webmanifest', url.origin);
    assetUrl.searchParams.set('__static', '1');
    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl, request));
    const manifest = await assetResponse.json();

    manifest.name = copy.name;
    manifest.short_name = copy.shortName;
    manifest.description = copy.description;
    manifest.lang = locale.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en-US';
    manifest.shortcuts = [
      {
        name: copy.shortcuts.newList,
        short_name: copy.shortcuts.newList,
        url: '/lists/new',
        icons: [{ src: '/pwa-192x192.png?v=3', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: copy.shortcuts.archive,
        short_name: copy.shortcuts.archive,
        url: '/archive',
        icons: [{ src: '/pwa-192x192.png?v=3', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: copy.shortcuts.settings,
        short_name: copy.shortcuts.settings,
        url: '/settings',
        icons: [{ src: '/pwa-192x192.png?v=3', sizes: '192x192', type: 'image/png' }],
      },
    ];

    return new Response(JSON.stringify(manifest), {
      headers: {
        'content-type': 'application/manifest+json; charset=utf-8',
        'cache-control': 'no-cache',
      },
    });
  },
};
