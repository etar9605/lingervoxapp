import { fnv1a32 } from './fnv1a32';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // bỏ 0 O 1 I vì dễ đọc nhầm
const CODE = /^LVX-BEARER-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

const format = (first: number, second: number) =>
  `LVX-BEARER-${[first, second]
    .map((n) => [27, 22, 17, 12].map((shift) => ALPHABET[(n >>> shift) & 31]).join(''))
    .join('-')}`;

/** Mã riêng của một ký giả, để nhận ra người đó. Nó nằm trong tệp sao lưu nên không chứng minh được gì. */
export function newBearerCode(): string {
  const [first, second] = crypto.getRandomValues(new Uint32Array(2));
  return format(first, second);
}

/**
 * Mã kiểu cũ (`LVX-BEARER-001`…) trùng nhau giữa các máy. Mã mới tính từ ngày tạo danh tính, nên máy
 * đang dùng và tệp sao lưu cũ của cùng một người ra cùng một mã.
 */
export function upgradeBearerCode(code: unknown, createdAt: unknown): string {
  if (typeof code === 'string' && CODE.test(code)) return code;
  if (typeof createdAt !== 'string' || !createdAt) return '';
  return format(parseInt(fnv1a32(`a${createdAt}`), 16), parseInt(fnv1a32(`b${createdAt}`), 16));
}
