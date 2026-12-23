import type { CatalogueCandidate, CatalogueMatch } from '../contract.js';
import type { Db, MedicineRow } from '../repositories/db.js';

/** Different medicines at least this close to an exact match are worth warning about. */
const LOOKALIKE = 0.5;

/** listed: some catalogue entry has exactly this name, even if it is unclear which one is meant. */
export interface MatchOutcome { match: CatalogueMatch; lookalikes: string[]; listed: boolean }

const cleanName = (s: string) => s.replace(/^(tab|cap|syp|syr|inj|oint|susp)s?[.\s]+/i, '').replace(/\s+/g, ' ').trim();
const uniqueBy = <T>(xs: T[], k: (x: T) => string) => [...new Map(xs.map((x) => [k(x), x])).values()];

/** The same ingredients written two ways: "Ceftriaxone (as sodium)" and "ceftriaxone sodium eq. to Ceftriaxone". Different salts stay different. */
export const ingredientKey = (generic: string | null) => (generic ?? '').toLowerCase().split(' + ')
  .map((g) => g.replace(/^.*(?:\b|(?<=[a-z]))(?:eq\.?|equivalent|equal)(?:\s*to\b\.?|\s*\.|(?<=\.))\s*/, '').replace(/\(?\bas\b.*$/, '').replace(/\b(?:usp|bp|base)\b/g, '')
    .replace(/\bhydrochloride\b/g, 'hcl').replace(/sulphate/g, 'sulfate').replace(/[^a-z0-9]+/g, ' ').trim())
  .sort().join('+');

/** Pure decision: given catalogue rows for one written name, say what may be claimed about it. */
export function decideMatch(rows: MedicineRow[], nameIsClear: boolean): MatchOutcome {
  const candidatesOf = (rs: MedicineRow[]): CatalogueCandidate[] =>
    uniqueBy(rs.map((r) => ({ brand_name: r.brand_name, generic_name: r.generic_name })), (c) => `${c.brand_name.toLowerCase()}|${ingredientKey(c.generic_name)}`);
  const base = { matched_brand: null, generic_name: null, known_strengths: [], is_demo: rows.some((r) => r.is_demo) };

  const exact = rows.filter((r) => r.is_exact);
  const brands = candidatesOf(exact);
  // An exact hit counts only if the handwriting was clear and it points at a single medicine.
  if (nameIsClear && brands.length === 1) {
    const brand = brands[0]!;
    const lookalikes = uniqueBy(
      rows.filter((r) => !r.is_exact && r.similarity >= LOOKALIKE && ingredientKey(r.generic_name) !== ingredientKey(brand.generic_name)).map((r) => r.brand_name), (n) => n.toLowerCase());
    return {
      listed: true, lookalikes,
      match: {
        ...base, status: 'exact', matched_brand: brand.brand_name, generic_name: brand.generic_name, candidates: [],
        known_strengths: [...new Set(exact.flatMap((r) => r.strength ?? []))],
      },
    };
  }
  // The prescription may use a generic name sold under many brands. That confirms the generic, not a brand.
  const generics = new Set(brands.map((b) => ingredientKey(b.generic_name)));
  if (nameIsClear && brands.length > 1 && generics.size === 1 && brands[0]!.generic_name) {
    return {
      listed: true, lookalikes: [],
      match: {
        ...base, status: 'exact', generic_name: brands[0]!.generic_name, candidates: [],
        known_strengths: [...new Set(exact.flatMap((r) => r.strength ?? []))],
      },
    };
  }
  const candidates = candidatesOf(rows).slice(0, 4);
  return { listed: exact.length > 0, lookalikes: [], match: { ...base, status: candidates.length ? 'possible' : 'none', candidates } };
}

/** Does the written text name every ingredient of this medicine, and nothing else? "Glargine" does for "Insulin Glargine". */
function confirms(written: string, generic: string | null): boolean {
  if (!generic) return false;
  const words = ingredientKey(written).split(/[ +]/).filter((w) => w && w !== 'and');
  const ingredients = ingredientKey(generic).split('+').map((g) => g.split(' '));
  return words.length > 0 && words.every((w) => ingredients.some((g) => g.includes(w))) && ingredients.every((g) => g.some((w) => words.includes(w)));
}

/** "Brand (ingredient)", in either order. The brand is confirmed only if the other part agrees with it; otherwise the user chooses. */
export function decideBracketed(parts: { text: string; rows: MedicineRow[] }[], nameIsClear: boolean): MatchOutcome {
  const sides = parts.map((p, i) => ({ ...p, other: parts[1 - i]!.text, brandRows: p.rows.filter((r) => r.generic_name?.toLowerCase() !== p.text.toLowerCase()) }));
  for (const s of sides) {
    const outcome = decideMatch(s.rows, nameIsClear);
    if (outcome.match.matched_brand && confirms(s.other, outcome.match.generic_name)) return outcome;
  }
  const rank = (r: MedicineRow, other: string) => (r.is_exact ? 0 : confirms(other, r.generic_name) ? 1 : 2);
  // Within a rank the two sides take turns, so close ingredient names cannot crowd out a close brand name.
  const suggestions = sides.flatMap((s) => s.brandRows.map((r, place) => ({ r, place, rank: rank(r, s.other) }))).sort((a, b) => a.rank - b.rank || a.place - b.place).map((x) => x.r);
  return { ...decideMatch(suggestions.length ? suggestions : parts.flatMap((p) => p.rows), false), listed: sides.some((s) => s.brandRows.some((r) => r.is_exact)) };
}

/** Clearly read names with no exact catalogue entry, for a person to review. Unclear readings are left out: they are more likely misread. */
export async function recordMissing(db: Db, names: { text: string | null; clear: boolean }[], matches: MatchOutcome[]): Promise<void> {
  const missing = names.flatMap((n, i) => {
    const name = cleanName(n.text ?? '');
    return n.clear && !matches[i]!.listed && /[a-z]{3}/i.test(name) && name.length <= 60 ? [name] : [];
  });
  if (missing.length) await db.call('record_missing_medicines', { p_names: missing });
}

export async function matchMedicines(db: Db, names: { text: string | null; clear: boolean }[]): Promise<MatchOutcome[]> {
  if (!names.length) return [];
  const written = names.map((n) => cleanName(n.text ?? ''));
  const split = written.map((w) => /^([^()]+)\(([^()]+)\)$/.exec(w)?.slice(1).map(cleanName) ?? []);
  const queries = [...written, ...split.flat()];
  const rows = await db.call<MedicineRow>('match_medicines', { p_names: queries });
  const rowsAt = (i: number) => rows.filter((r) => r.query_index === i);
  let next = names.length;
  return names.map((n, i) => {
    const parts = split[i]!.map((text) => ({ text, rows: rowsAt(next++) }));
    const whole = n.text ? rowsAt(i) : [];
    return parts.length && !whole.some((r) => r.is_exact) ? decideBracketed(parts, n.clear) : decideMatch(whole, n.clear);
  });
}
