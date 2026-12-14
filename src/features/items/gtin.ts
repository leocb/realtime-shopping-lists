const GTIN_LENGTHS = new Set([8, 12, 13, 14]);

function checkDigit(digits: string): number {
  const startWeight = digits.length % 2 === 1 ? 1 : 3;
  let sum = 0;
  for (let index = 0; index < digits.length - 1; index += 1) {
    const weight = startWeight === 1 ? (index % 2 === 0 ? 1 : 3) : index % 2 === 0 ? 3 : 1;
    sum += Number(digits[index]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}

export function validGtin(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits) || !GTIN_LENGTHS.has(digits.length)) return null;
  return checkDigit(digits) === Number(digits.at(-1)) ? digits : null;
}

export function findGtin(value: string | null | undefined): string | null {
  if (!value) return null;
  const direct = validGtin(value);
  if (direct) return direct;

  for (const run of value.match(/\d[\d\s-]*/g) ?? []) {
    for (const group of run.match(/\d+/g) ?? []) {
      const valid = validGtin(group);
      if (valid) return valid;
    }

    const spaced = run.replace(/[\s-]/g, '');
    const valid = validGtin(spaced);
    if (valid) return valid;
  }
  return null;
}
