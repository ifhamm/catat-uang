const CHUNK_SIZE = 0x2000;

type Uint8ArrayWithToBase64 = Uint8Array & {
  toBase64?: () => string;
};

/**
 * Encodes an ArrayBuffer or Uint8Array to Base64 using the fastest native path
 * available in the runtime so large audio/image uploads stay well within the
 * Cloudflare Workers Free Tier 10 ms CPU budget.
 */
export function arrayBufferToBase64(input: ArrayBuffer | Uint8Array): string {
  const bytes = (
    input instanceof Uint8Array ? input : new Uint8Array(input)
  ) as Uint8ArrayWithToBase64;
  if (bytes.length === 0) return '';

  // 1. Native TC39 Uint8Array.prototype.toBase64() when supported by V8/workerd.
  if (typeof bytes.toBase64 === 'function') {
    return bytes.toBase64();
  }

  // 2. Native Buffer via Cloudflare `nodejs_compat` (~60x faster than JS btoa loops).
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }

  // 3. Pure Web Standard fallback.
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const slice = bytes.subarray(i, i + CHUNK_SIZE);
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(''));
}
