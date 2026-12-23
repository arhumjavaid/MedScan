import { expect, test } from 'vitest';
import { convertDrap, convertPriceList, readComposition, splitName } from '../src/drap.js';
import { ingredientKey } from '../src/services/medicine.service.js';

test.each([
  ['Axitrim 250mg Dry Injection (I.M)', 'Axitrim', '250mg'],
  ['Sitalip tablet 50/1000', 'Sitalip', '50/1000'],
  ['Metagliptin 50/500mg Tablet', 'Metagliptin', '50/500mg'],
  ['Novanal20mg/ml Injection', 'Novanal', '20mg/ml'],
  ['Lgnil Syrup 5mg/5ml', 'Lgnil', '5mg/5ml'],
  ['Mirexia XR Tablet 25mg', 'Mirexia XR', '25mg'],
  ['Isart-H Plus 300mg/12.5mg Tablet', 'Isart-H Plus', '300mg/12.5mg'],
  ['Eva 100ml Injection', 'Eva', null],
  ['BENPRO-360 INJECTABLE SUSPENSION', 'BENPRO-360', null],
  ['Elydox-20/40/50/1 Oral Water Soluble Powder', 'Elydox-20/40/50/1', null],
  ['MMS 0.1% Lotion', 'MMS', '0.1%'],
  ['Ckbenz Lotion 25%w/v', 'Ckbenz', '25%w/v'],
  ['Valpharm-80mg Tablets', 'Valpharm', '80mg'],
  ['Omefix-40 40/1100Capsules', 'Omefix-40', '40/1100'],
  ['Palfepim Injection 500mgIM/IV', 'Palfepim', '500mg'],
  ['Cefotac Dry Injection 250mg IV or IM', 'Cefotac', '250mg'],
  ['Dap-Tab 10mg Tablets', 'Dap-Tab', '10mg'],
  ['Ondaset 8mgTablet', 'Ondaset', '8mg'],
  ['A-V 10mg tablets', 'A-V', '10mg'],
  ['Bezip 0.4 mg SR Capsule', 'Bezip SR', '0.4 mg'],
])('%s', (full, brand, strength) => {
  expect(splitName(full)).toMatchObject({ brand, strength });
});

test('joins the ingredients of one product and keeps the registered name', () => {
  const base = { registration_holder: 'H', registration_number: '1', brand_name: 'Sitagliptin DS Tablet' };
  const out = convertDrap([{ ...base, generic_name: 'Sitagliptin' }, { ...base, generic_name: 'Metformin' }]);
  expect(out).toHaveLength(1);
  expect(out[0]).toMatchObject({ brand_name: 'Sitagliptin DS', generic_name: 'Metformin + Sitagliptin', alternative_names: 'Sitagliptin DS Tablet', likely_veterinary: false });
});

test.each([
  ['Each vial contains:Meropenem as trihydrate...500mg (USP Specifications)', 'Meropenem as trihydrate'],
  ['Budesonide 400mcgFormoterol Fumarate Dihydrate 12mcg', 'Budesonide + Formoterol Fumarate Dihydrate'],
  ['Each vial containsBevacizumab 100mg', 'Bevacizumab'],
  ['Each vial contains: Amoxycillin (as Amoxycillin Sodium)…………500mg , Claulanic Acid (as Potasium)…..100mg', 'Amoxycillin (as Amoxycillin Sodium) + Claulanic Acid (as Potasium)'],
  ['Each vial contains:Vancomycin……...1000mg as Vancomycin Hydrochloride USP', 'Vancomycin as Vancomycin Hydrochloride'],
])('composition %s', (text, generic) => { expect(readComposition(text).generic).toBe(generic); });

test('a number in the name is the strength only when the composition agrees', () => {
  const row = { product_name: 'Riperidon-2 Tablets', composition: 'Risperidone……2mg', manufacturer: 'M', registration_number: '1' };
  expect(convertPriceList([row])[0]).toMatchObject({ brand_name: 'Riperidon', strength: '2mg' });
  expect(convertPriceList([{ ...row, composition: 'Risperidone……4mg' }])[0]).toMatchObject({ brand_name: 'Riperidon-2', strength: '4mg' });
});

test('ingredient spellings are equal, different salts are not', () => {
  expect(ingredientKey('Ceftriaxone (as sodium)')).toBe(ingredientKey('ceftriaxone sodium eq. to Ceftriaxone'));
  expect(ingredientKey('Diclofenac sodium')).not.toBe(ingredientKey('Diclofenac potassium'));
});

test('composition text glued to a product name is cut off, and stray numbers are skipped', () => {
  const row = { product_name: 'Claraze TabletEach contains:Clarithromycin', composition: 'Clarithromycin 250mg', manufacturer: 'M', registration_number: '1' };
  expect(convertPriceList([row])[0]).toMatchObject({ brand_name: 'Claraze', strength: '250mg' });
  expect(convertPriceList([{ ...row, product_name: '0.941666666666667' }])).toEqual([]);
});
