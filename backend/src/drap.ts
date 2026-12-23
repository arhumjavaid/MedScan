// Turns the DRAP register (one row per ingredient, strength and form inside the brand name) into catalogue rows.
// It only moves text that is literally there. Words such as Plus, DS, XR or Forte stay in the brand: they mark different medicines.

const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;
const UNIT = String.raw`(?:micrograms?|mcg|µg|ug|mg|gms?|g|kg|miu|m\.i\.u|iu|i\.u|units?|mmol|meq|ml|ltr|l|%)(?!(?!tab|cap|inj|vial)[a-z])\.?|%(?=\s*w\/)|mg(?=i[mv]\b)`;
const PART = String.raw`(?:${NUM}\s*(?:${UNIT})?(?:\s*w\/[wv])?)`;
// Needs a unit somewhere, or a standalone ratio such as 50/1000.
const STRENGTH = new RegExp(String.raw`(?<![\d.\/])${PART}(?:\s*[\/+]\s*(?:${PART}|${UNIT}|dose|vial))*`, 'gi');
const FORM = /(?<!-)(?:\b(?:film|enteric|sugar)[ -]coated\b|\b(?:tab(?:let)?s?|caps?(?:ules?)?|inj(?:ection)?s?|injectable|infusion|syrup|syp|(?:dry )?(?:powder )?suspension|(?:oral )?(?:dry )?(?:water soluble )?(?:oral )?powder|oral|dry|liquid|solution|sachets?|cream|ointment|gel|lotion|(?:eye |ear |nasal |oral )*(?:drops?|spray)|granules|vials?|ampoules?|respules|rotacaps|inhaler|suppositor(?:y|ies)|pessar(?:y|ies)|sterile|lyophilized|ophthalmic|opthalmic|topical|vaginal|chewable|dispersible|effervescent|bolus|drench|for|i\.?v|i\.?m)\b\.?)/gi;

export function splitName(full: string): { brand: string; strength: string | null; form: string | null } {
  const strengths: string[] = [], forms: string[] = [];
  let rest = full.replace(STRENGTH, (m, offset: number) => {
    const text = m.trim();
    if (full[offset - 1] === '-' && !new RegExp(String.raw`^${NUM}\s*(?:${UNIT})`, 'i').test(text)) return m; // Omefix-40, Elydox-20/40
    const hasUnit = new RegExp(UNIT, 'i').test(text);
    if (!hasUnit && !(text.includes('/') && /(^|\s)$/.test(full.slice(0, offset)))) return m;
    if (!/^[\d,.]+\s*(ml|ltr|l)\.?$/i.test(text)) strengths.push(text.replace(/\s+/g, ' ')); // a bare volume is a pack size
    return ' ';
  });
  rest = rest.replace(FORM, (m) => { forms.push(m.trim()); return ' '; });
  const brand = rest.replace(/\s+or\s*$/i, ' ').replace(/\(\s*[^a-z0-9]*\)/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s\-,.\/&+]+|[\s\-,.\/&+(]+$/g, '').trim();
  if (brand.replace(/[^a-z]/gi, '').length < 2) return { brand: full, strength: strengths.join(' + ') || null, form: forms.join(' ') || null };
  return { brand, strength: strengths.join(' + ') || null, form: forms.join(' ') || null };
}

// ponytail: the register has no human/veterinary column, so this is a word list. It will miss some and is not an official label.
const VET = /\bvet|veterinary|poultry|cattle|\bbolus\b|\bdrench\b|premix|water soluble|mineral powder|tylosin|tilmicosin|enrofloxacin|florfenicol|oxyclozanide|closantel|toltrazuril|diclazuril|amprolium|salinomycin|maduramicin|buparvaquone|imidocarb|diminazene|marbofloxacin|flunixin|doramectin|nitroxynil|ceftiofur|cefquinome|tiamulin|halofuginone|apramycin/i;

export interface DrapProduct {
  brand_name: string; generic_name: string; strength: string; dosage_form: string;
  manufacturer: string; registration_number: string; alternative_names: string; likely_veterinary: boolean;
}

export function convertDrap(rows: Record<string, string>[]): DrapProduct[] {
  const tidy = (s = '') => s.replace(/\s+/g, ' ').trim();
  const groups = new Map<string, { full: string; holder: string; reg: string; generics: Map<string, string> }>();
  for (const r of rows) {
    const full = tidy(r.brand_name), holder = tidy(r.registration_holder), reg = tidy(r.registration_number).replace(/,$/, '');
    const key = [reg, holder, full].join('|').toLowerCase();
    const g = groups.get(key) ?? { full, holder, reg, generics: new Map() };
    const generic = tidy(r.generic_name);
    if (generic) g.generics.set(generic.toLowerCase(), generic);
    groups.set(key, g);
  }
  return [...groups.values()].map(({ full, holder, reg, generics }) => {
    const { brand, strength, form } = splitName(full);
    const generic_name = [...generics.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v).join(' + ');
    return {
      brand_name: brand, generic_name, strength: strength ?? '', dosage_form: form ?? '', manufacturer: holder,
      registration_number: reg, alternative_names: brand === full ? '' : full.replaceAll(';', ','),
      likely_veterinary: VET.test(`${full} ${generic_name}`),
    };
  });
}

const AMOUNT = String.raw`[<>]?\s*${NUM}\s*(?:x\s*10\s*\d+\s*)?(?:(?:${UNIT}|billion|million)(?:\s*w\/[wv])?)(?:\s*\/\s*(?:${NUM}\s*)?(?:ml|vial|dose|g|tablet|capsule))?`;

/** "Each tablet contains: Amoxicillin (as trihydrate)....500mg" -> ingredient names, plus the amounts as printed. */
export function readComposition(text: string): { generic: string; amounts: string[] } {
  const body = text.replace(/[\s\S]*\bcon(?:tain|tian|atin|atain)s?\s*[:;\-–]*\s*/i, '').replace(/…/g, '...')
    .replace(/(\d\s*(?:mcg|mg|gm|g|ml|IU|MG|GM))(?=[A-Z][a-z])/g, '$1 ') // "400mcgFormoterol"
    .replace(/\(?\b(?:as per )?(?:innovator'?s?|manufacturer'?s?|usp|u\.s\.p|bp|b\.p|ph\.? ?eur|jp|in-?house|international pharmacopo?eia)\b\.?(?:\s*(?:specifications?|specs?)\b\.?)?\s*\)?/gi, ' ')
    .replace(/\(?\s*\bspec(?:ifications?|s)?\b\.?\s*\)?/gi, ' ');
  const amounts: string[] = [];
  const parts = body.replace(new RegExp(AMOUNT, 'gi'), (m) => { amounts.push(m.trim()); return '\u0000'; }).split(/\u0000|\.{2,}|\s[+&]\s|\+/)
    .map((p) => p.replace(/\s+/g, ' ').replace(/^[\s.,;:\-–\/+&*)]+|[\s.,;:\-–\/+&*(]+$/g, '').replace(/^(?:and|with)\s+/i, '').replace(/[\s,]*\b(?:eq\.?|equivalent|equal)(?:\s+to)?$/i, '').trim());
  const names: string[] = [];
  for (const p of parts) {
    if (!/[a-z]{3}/i.test(p) || /flavou?red|syrup base/i.test(p) || /^\(?(?:each|per|vial|approximately|tab(?:let)?s?|cap(?:sule)?s?|inj|dose|base|iu|ph\.?)\)?$/i.test(p)) continue;
    // "Vancomycin 500mg as hydrochloride": the tail belongs to the ingredient before it.
    if (names.length && /^\(?(?:as|eq|equivalent)\b/i.test(p)) names[names.length - 1] += ` ${p}`;
    else names.push(p);
  }
  // Removing an amount can leave half a bracket pair behind.
  const balance = (n: string) => (n.split('(').length === n.split(')').length ? n : n.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim());
  return { generic: [...new Set(names.map(balance))].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)).join(' + '), amounts };
}

/** DRAP price index rows: one row per pack size, composition in free text. */
export function convertPriceList(rows: Record<string, string>[]): DrapProduct[] {
  const out = new Map<string, DrapProduct>();
  for (const r of rows) {
    const manufacturer = r.manufacturer!, printed = r.product_name!;
    let full = printed.replace(/\(\s*change of[\s\S]*$/i, '').replace(/\beach\b[\s\S]*$/i, '').replace(/(?<=[a-z)\d])Each\b[\s\S]*$/, '')
      .replace(/\(?\bUSP(?:\s*spec\w*\.?)?\s*\)?/gi, ' ').replace(/\s+/g, ' ').trim();
    if (full.toLowerCase().startsWith(manufacturer.toLowerCase())) full = full.slice(manufacturer.length).replace(/^[\s\-–:]+/, '');
    full ||= printed;
    if (full.replace(/[^a-z]/gi, '').length < 2) continue; // a stray number, not a name
    const name = splitName(full);
    const { generic, amounts } = readComposition(r.composition!);
    let { brand, strength } = name;
    if (!strength && amounts.length === 1 && /tab|cap/i.test(name.form ?? '')) {
      strength = amounts[0]!;
      // "Riperidon-2" with 2mg in the composition: the 2 is the strength, not part of the name.
      const tail = brand.match(/^(.*[a-z].*?)[\s\-]+(\d+(?:\.\d+)?)$/i);
      if (tail && Number(tail[2]) === parseFloat(strength.replace(/,/g, ''))) brand = tail[1]!.replace(/[\s\-]+$/, '');
    }
    const p: DrapProduct = {
      brand_name: brand, generic_name: generic, strength: strength ?? '', dosage_form: name.form ?? '', manufacturer,
      registration_number: r.registration_number!, alternative_names: brand === full ? '' : full.replaceAll(';', ','),
      likely_veterinary: VET.test(`${full} ${generic}`),
    };
    out.set([p.registration_number, p.brand_name, p.strength].join('|').toLowerCase(), p);
  }
  return [...out.values()];
}
