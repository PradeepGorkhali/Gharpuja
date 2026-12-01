import React, { useEffect, useState } from 'react';
import { CalendarDays, RefreshCw, Sparkles } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

const HOROSCOPE_API_URL = 'https://freehoroscopeapi.com/api/v1/get-horoscope/daily';
const TRANSLATION_API_URL = 'https://api.mymemory.translated.net/get';
const MAX_TRANSLATION_BYTES = 450;

const ZODIAC_SIGNS = [
  { id: 'aries', name: 'मेष', glyph: '♈' },
  { id: 'taurus', name: 'वृष', glyph: '♉' },
  { id: 'gemini', name: 'मिथुन', glyph: '♊' },
  { id: 'cancer', name: 'कर्कट', glyph: '♋' },
  { id: 'leo', name: 'सिंह', glyph: '♌' },
  { id: 'virgo', name: 'कन्या', glyph: '♍' },
  { id: 'libra', name: 'तुला', glyph: '♎' },
  { id: 'scorpio', name: 'वृश्चिक', glyph: '♏' },
  { id: 'sagittarius', name: 'धनु', glyph: '♐' },
  { id: 'capricorn', name: 'मकर', glyph: '♑' },
  { id: 'aquarius', name: 'कुम्भ', glyph: '♒' },
  { id: 'pisces', name: 'मीन', glyph: '♓' },
];

function splitIntoTranslationChunks(text) {
  const encoder = new TextEncoder();
  const chunks = [];
  let chunk = '';

  for (const word of text.match(/\S+\s*/g) || []) {
    if (chunk && encoder.encode(chunk + word).length > MAX_TRANSLATION_BYTES) {
      chunks.push(chunk.trim());
      chunk = '';
    }
    if (encoder.encode(word).length > MAX_TRANSLATION_BYTES) {
      throw new Error('Horoscope text contains an oversized word');
    }
    chunk += word;
  }

  if (chunk.trim()) chunks.push(chunk.trim());
  return chunks;
}

async function translateToNepali(text, signal) {
  const chunks = splitIntoTranslationChunks(text);
  const translatedChunks = [];

  for (const chunk of chunks) {
    const params = new URLSearchParams({ q: chunk, langpair: 'en|ne' });
    const response = await fetch(`${TRANSLATION_API_URL}?${params}`, { signal });
    if (!response.ok) {
      throw new Error(`Nepali translation failed with status ${response.status}`);
    }

    const result = await response.json();
    const translatedText = result?.responseData?.translatedText;
    if (
      result?.responseStatus !== 200 ||
      result?.quotaFinished ||
      typeof translatedText !== 'string' ||
      !translatedText.trim()
    ) {
      throw new Error('Nepali translation API returned an invalid response');
    }
    translatedChunks.push(translatedText.trim());
  }

  return translatedChunks.join(' ');
}

export function HoroscopeView() {
  const { t } = useI18n();
  const [selectedSign, setSelectedSign] = useState('aries');
  const [reading, setReading] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHoroscope() {
      setLoading(true);
      setError(false);

      try {
        const response = await fetch(
          `${HOROSCOPE_API_URL}?sign=${encodeURIComponent(selectedSign)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error(`Horoscope request failed with status ${response.status}`);
        }

        const result = await response.json();
        const data = result?.data;
        const readingDate = new Date(`${data?.date}T00:00:00Z`);
        if (
          typeof data?.date !== 'string' ||
          Number.isNaN(readingDate.getTime()) ||
          typeof data?.horoscope !== 'string' ||
          !data.horoscope.trim()
        ) {
          throw new Error('Horoscope API returned an invalid response');
        }

        const translatedHoroscope = await translateToNepali(data.horoscope, controller.signal);
        setReading({ ...data, horoscope: translatedHoroscope });
      } catch (requestError) {
        if (requestError.name === 'AbortError') return;
        console.error('Could not load daily horoscope in Nepali:', requestError);
        setReading(null);
        setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadHoroscope();
    return () => controller.abort();
  }, [selectedSign, retryCount]);

  const formattedDate = reading?.date
    ? new Intl.DateTimeFormat('ne-NP', {
        dateStyle: 'long',
        timeZone: 'UTC',
      }).format(new Date(`${reading.date}T00:00:00Z`))
    : '';

  return (
    <section className="max-w-5xl mx-auto w-full px-3 sm:px-6 py-6 sm:py-10">
      <header className="mb-6 sm:mb-8">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          {t.horoscopeEyebrow}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-red-950 mt-2">
          {t.horoscopeTitle}
        </h1>
        <p className="text-sm sm:text-base text-stone-700 mt-2 max-w-2xl">
          {t.horoscopeIntro}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section
          aria-labelledby="horoscope-sign-heading"
          className="bg-white border-2 border-amber-200 rounded-2xl p-4 sm:p-6"
        >
          <h2 id="horoscope-sign-heading" className="font-display text-lg font-semibold text-red-950">
            {t.chooseZodiacSign}
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-4">
            {ZODIAC_SIGNS.map((sign) => {
              const isSelected = selectedSign === sign.id;
              return (
                <button
                  key={sign.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSign(sign.id)}
                  className={`min-h-[76px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 ${
                    isSelected
                      ? 'bg-amber-100 border-amber-500 text-red-950 shadow-sm'
                      : 'bg-[#fffdfa] border-amber-200 text-stone-700 hover:bg-amber-50 hover:border-amber-400'
                  }`}
                >
                  <span className="text-2xl leading-none" aria-hidden="true">{sign.glyph}</span>
                  <span className="text-xs font-semibold">{sign.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-live="polite"
          aria-busy={loading}
          className="min-h-[320px] bg-gradient-to-br from-[#fff8eb] to-white border-2 border-amber-200 rounded-2xl p-5 sm:p-7 flex flex-col"
        >
          {loading ? (
            <div className="flex-1 grid place-items-center text-center text-stone-600">
              <p className="inline-flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                {t.horoscopeLoading}
              </p>
            </div>
          ) : error ? (
            <div className="flex-1 grid place-items-center text-center">
              <div>
                <p className="text-sm text-red-900">{t.horoscopeLoadFailed}</p>
                <button
                  type="button"
                  onClick={() => setRetryCount((count) => count + 1)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-800 text-white text-sm font-semibold hover:bg-red-900 min-h-[42px]"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  {t.horoscopeRetry}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider font-bold text-amber-800">
                    {t.dailyReadingLabel}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-red-950 mt-1">
                    {ZODIAC_SIGNS.find((sign) => sign.id === selectedSign)?.name}
                  </h2>
                </div>
                <span className="text-4xl text-amber-600" aria-hidden="true">
                  {ZODIAC_SIGNS.find((sign) => sign.id === selectedSign)?.glyph}
                </span>
              </div>
              <p className="inline-flex items-center gap-2 text-xs text-stone-600 mt-3">
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                {formattedDate}
              </p>
              <p className="text-sm sm:text-base text-stone-800 leading-relaxed mt-5">
                {reading?.horoscope}
              </p>
            </>
          )}

          <p className="border-t border-amber-200 pt-4 mt-6 text-xs text-stone-600">
            {t.horoscopeApiAttribution}{' '}
            <a
              href="https://freehoroscopeapi.com/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-red-800 underline underline-offset-2 hover:text-red-950"
            >
              {t.poweredByHoroscopeApi}
            </a>
            {' · '}
            {t.horoscopeTranslationAttribution}{' '}
            <a
              href="https://mymemory.translated.net/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-red-800 underline underline-offset-2 hover:text-red-950"
            >
              MyMemory
            </a>
          </p>
        </section>
      </div>
    </section>
  );
}
