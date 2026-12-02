const translationCache = new Map();

/**
 * Translate dynamic user-entered text between English ('en') and Marathi ('mr').
 * Uses Google Cloud Translation API when GOOGLE_TRANSLATE_API_KEY is configured,
 * falling back to MyMemory public API cleanly if no paid key is present.
 */
export async function translateText(text, source = 'en', target = 'mr') {
  const clean = (text || '').trim();
  if (!clean || source === target) return clean;

  const cacheKey = `${source}:${target}:${clean}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const googleKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (googleKey) {
    try {
      const res = await fetch(
        `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(
          googleKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: clean, source, target, format: 'text' }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const translated = data?.data?.translations?.[0]?.translatedText;
        if (translated) {
          translationCache.set(cacheKey, translated);
          return translated;
        }
      }
    } catch {
      // fall through to MyMemory fallback
    }
  }

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${source}|${target}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      if (translated && !translated.includes('MYMEMORY WARNING')) {
        translationCache.set(cacheKey, translated);
        return translated;
      }
    }
  } catch {
    // ignore network failure and return original text
  }

  return clean;
}
