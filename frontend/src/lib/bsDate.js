// Bikram Sambat (BS) <-> Gregorian (AD) Calendar Converter (2078 - 2087 BS)
// Anchor: 2078-01-01 BS === 2021-04-14 AD

export const BS_MONTH_DAYS = {
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
};

export const BS_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

export const BS_MONTHS_NE = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];

const AD_ANCHOR_UTC = Date.UTC(2021, 3, 14); // 2021-04-14 AD === 2078-01-01 BS
const BS_MIN_YEAR = 2078;
const BS_MAX_YEAR = 2087;
const MS_PER_DAY = 86400000;
const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toNepaliDigits(input) {
  return String(input).replace(/[0-9]/g, (d) => NEPALI_DIGITS[Number(d)]);
}

function parseAdParts(adDateStr) {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(adDateStr || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function formatAdFromUtc(utcMs) {
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function adToBs(adDateStr) {
  const parts = parseAdParts(adDateStr);
  if (!parts) return null;

  const targetUtc = Date.UTC(parts.year, parts.month - 1, parts.day);
  let remainingDays = Math.round((targetUtc - AD_ANCHOR_UTC) / MS_PER_DAY);
  if (remainingDays < 0) return null;

  for (let bsYear = BS_MIN_YEAR; bsYear <= BS_MAX_YEAR; bsYear += 1) {
    const months = BS_MONTH_DAYS[bsYear];
    for (let mIdx = 0; mIdx < 12; mIdx += 1) {
      const dim = months[mIdx];
      if (remainingDays < dim) {
        const bsMonth = mIdx + 1;
        const bsDay = remainingDays + 1;
        const monthNameEn = BS_MONTHS_EN[mIdx];
        const monthNameNe = BS_MONTHS_NE[mIdx];
        const bsDateStr = `${bsYear}-${String(bsMonth).padStart(2, '0')}-${String(bsDay).padStart(2, '0')}`;
        return {
          bsYear,
          bsMonth,
          bsDay,
          monthNameEn,
          monthNameNe,
          bsDateStr,
          formattedEn: `${monthNameEn} ${bsDay}, ${bsYear} BS`,
          formattedNe: `${toNepaliDigits(bsYear)} ${monthNameNe} ${toNepaliDigits(bsDay)}`,
        };
      }
      remainingDays -= dim;
    }
  }
  return null;
}

export function bsToAd(bsYear, bsMonth, bsDay) {
  const months = BS_MONTH_DAYS[bsYear];
  if (!months || bsMonth < 1 || bsMonth > 12) return null;
  const maxDay = months[bsMonth - 1];
  if (bsDay < 1 || bsDay > maxDay) return null;

  let offsetDays = 0;
  for (let y = BS_MIN_YEAR; y < bsYear; y += 1) {
    const yMonths = BS_MONTH_DAYS[y];
    if (!yMonths) return null;
    offsetDays += yMonths.reduce((acc, n) => acc + n, 0);
  }
  for (let m = 0; m < bsMonth - 1; m += 1) {
    offsetDays += months[m];
  }
  offsetDays += bsDay - 1;

  return formatAdFromUtc(AD_ANCHOR_UTC + offsetDays * MS_PER_DAY);
}

export function canStepBsMonth(bsYear, bsMonth, delta) {
  let nextY = bsYear;
  let nextM = bsMonth + delta;
  while (nextM < 1) {
    nextY -= 1;
    nextM += 12;
  }
  while (nextM > 12) {
    nextY += 1;
    nextM -= 12;
  }
  return Boolean(BS_MONTH_DAYS[nextY]);
}

export function stepBsMonth(bsYear, bsMonth, delta) {
  let nextY = bsYear;
  let nextM = bsMonth + delta;
  while (nextM < 1) {
    nextY -= 1;
    nextM += 12;
  }
  while (nextM > 12) {
    nextY += 1;
    nextM -= 12;
  }
  if (!BS_MONTH_DAYS[nextY]) {
    return { bsYear, bsMonth };
  }
  return { bsYear: nextY, bsMonth: nextM };
}

export function getBsMonthGrid(bsYear, bsMonth) {
  const months = BS_MONTH_DAYS[bsYear];
  if (!months || bsMonth < 1 || bsMonth > 12) {
    return { daysInMonth: 30, firstWeekday: 0, cells: [], adSpanLabel: '' };
  }
  const daysInMonth = months[bsMonth - 1];
  const firstAd = bsToAd(bsYear, bsMonth, 1);
  const lastAd = bsToAd(bsYear, bsMonth, daysInMonth);
  const firstParts = parseAdParts(firstAd);
  const firstWeekday = firstParts
    ? new Date(Date.UTC(firstParts.year, firstParts.month - 1, firstParts.day)).getUTCDay()
    : 0;

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ bsDay: null, bsDateStr: null, adDateStr: null, adDay: null });
  }
  for (let bsDay = 1; bsDay <= daysInMonth; bsDay += 1) {
    const adDateStr = bsToAd(bsYear, bsMonth, bsDay);
    const adParts = parseAdParts(adDateStr);
    const bsDateStr = `${bsYear}-${String(bsMonth).padStart(2, '0')}-${String(bsDay).padStart(2, '0')}`;
    cells.push({
      bsDay,
      bsDateStr,
      adDateStr,
      adDay: adParts?.day || null,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ bsDay: null, bsDateStr: null, adDateStr: null, adDay: null });
  }

  let adSpanLabel = '';
  if (firstAd && lastAd) {
    const f = parseAdParts(firstAd);
    const l = parseAdParts(lastAd);
    if (f && l) {
      const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
      const m1 = fmt.format(new Date(Date.UTC(f.year, f.month - 1, f.day)));
      const m2 = fmt.format(new Date(Date.UTC(l.year, l.month - 1, l.day)));
      adSpanLabel =
        f.year === l.year ? `${m1}/${m2} ${f.year}` : `${m1} ${f.year}/${m2} ${l.year}`;
    }
  }

  return { daysInMonth, firstWeekday, cells, adSpanLabel };
}

export function getBsMonthYearLabel(bsYear, bsMonth, lang) {
  const mIdx = bsMonth - 1;
  if (lang === 'ne') {
    return `${BS_MONTHS_NE[mIdx] || ''} ${toNepaliDigits(bsYear)} वि.सं.`;
  }
  return `${BS_MONTHS_EN[mIdx] || ''} ${bsYear} BS`;
}

export function formatBsDateOnly(adDateStr, lang) {
  const bs = adToBs(adDateStr);
  if (!bs) return adDateStr;
  return lang === 'ne' ? bs.formattedNe : bs.formattedEn;
}

export function formatBookingDateDual(adDateStr, lang) {
  const bs = adToBs(adDateStr);
  if (!bs) return adDateStr;
  if (lang === 'ne') {
    return `${bs.formattedNe} (${adDateStr})`;
  }
  return `${bs.formattedEn} (${adDateStr})`;
}
