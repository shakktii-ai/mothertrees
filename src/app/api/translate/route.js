import { NextResponse } from 'next/server';
import { translateText } from '@/lib/translate';

export async function POST(request) {
  try {
    const body = await request.json();
    const { text, source = 'en', target = 'mr' } = body;
    if (!text) {
      return NextResponse.json({ translatedText: '' });
    }
    const translatedText = await translateText(text, source, target);
    return NextResponse.json({ translatedText });
  } catch (err) {
    console.error('Translate API error:', err);
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
