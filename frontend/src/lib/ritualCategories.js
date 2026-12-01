export const RITUAL_CATEGORIES = {
  knowledge: {
    label: { en: 'ज्ञान संग्रह', ne: 'ज्ञान संग्रह' },
    categories: [
      { id: 'puja-vidhi', label: { en: 'पूजा विधि', ne: 'पूजा विधि' } },
      { id: 'stotra-mantra', label: { en: 'स्तोत्र र मन्त्र', ne: 'स्तोत्र र मन्त्र' } },
      { id: 'vrat-katha', label: { en: 'व्रत र कथा', ne: 'व्रत र कथा' } },
      { id: 'sanskar', label: { en: 'संस्कार', ne: 'संस्कार' } },
    ],
  },
  materials: {
    label: { en: 'पूजा सामग्री', ne: 'पूजा सामग्री' },
    categories: [
      { id: 'nitya-puja', label: { en: 'नित्य पूजा', ne: 'नित्य पूजा' } },
      { id: 'jeevan-sanskar', label: { en: 'जीवन संस्कार', ne: 'जीवन संस्कार' } },
      { id: 'ghar-shubharambh', label: { en: 'घर र शुभारम्भ', ne: 'घर र शुभारम्भ' } },
      { id: 'shanti-aradhana', label: { en: 'शान्ति र आराधना', ne: 'शान्ति र आराधना' } },
      { id: 'pitri-karya-daan', label: { en: 'पितृ कार्य र दान', ne: 'पितृ कार्य र दान' } },
      { id: 'vrat-parva', label: { en: 'व्रत र पर्व', ne: 'व्रत र पर्व' } },
    ],
  },
};

export function getRitualCategoryLabel(section, category, lang = 'ne') {
  return RITUAL_CATEGORIES[section]?.categories.find((item) => item.id === category)?.label[lang]
    || '';
}
