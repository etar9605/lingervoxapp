export function fnv1a32(input: string): string {
  const offset = 0x811c9dc5;
  const prime = 0x01000193;

  let hash = offset;
  const encoder = new TextEncoder();
  const bytes = encoder.encode(input);

  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, prime) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
}
