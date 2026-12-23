/**
 * Utility functions for handling character image uploads, scaling, and compression.
 * Preserves 100% of alpha transparency (using WebP/PNG) just like Codex illustrations.
 */
import { CODEX_IMAGE_BASE64_MAP } from '../data/codex-images';

/** GIF và SVG được giữ nguyên nên phải chặn từ đầu: cả app chỉ có khoảng 5 MB để lưu. */
export const MAX_RAW_IMAGE_BYTES = 1024 * 1024;
export const IMAGE_TOO_LARGE = 'image-too-large';

export function processImageFile(file: File): Promise<string> {
  const keepOriginal = file.type === 'image/svg+xml' || file.type === 'image/gif';
  if (keepOriginal && file.size > MAX_RAW_IMAGE_BYTES) {
    return Promise.reject(new Error(IMAGE_TOO_LARGE));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) {
        reject(new Error('Failed to read file'));
        return;
      }

      // If svg or gif, keep original
      if (keepOriginal) {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Clear canvas to transparent so PNG/WebP alpha channel is preserved
          ctx.clearRect(0, 0, width, height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Use WebP to preserve alpha transparency while keeping size small (like Codex images),
          // falling back to PNG if WebP encoding is not supported by the browser.
          let compressed = canvas.toDataURL('image/webp', 0.88);
          if (!compressed.startsWith('data:image/webp')) {
            compressed = canvas.toDataURL('image/png');
          }
          resolve(compressed);
        } else {
          resolve(result);
        }
      };
      // Máy không đọc được thì có lưu cũng không hiện được, chỉ tốn chỗ
      img.onerror = () => reject(new Error('Unreadable image'));
      img.src = result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Repairs legacy character images that were previously converted to `data:image/jpeg`
 * (which turned transparent backgrounds into solid #000000 black).
 * - If the character matches a known Codex illustration with transparency (e.g. Lâm Kiều Nguyệt),
 *   restores the pristine transparent WebP from CODEX_IMAGE_BASE64_MAP.
 * - Otherwise, if all 4 corners of a `data:image/jpeg` image are solid black (#000000 from canvas flattening),
 *   flood-fills from the edges to restore alpha transparency and re-encodes as `data:image/webp`.
 */
export function repairLegacyBlackJpegImage(
  dataUrl: string,
  characterName?: string
): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image/jpeg')) {
      resolve(dataUrl);
      return;
    }

    // Check if character name matches a known transparent Codex character illustration
    if (characterName) {
      const norm = characterName
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
      if (
        (norm.includes('lam kieu nguyet') || norm.includes('kieu nguyet lam')) &&
        CODEX_IMAGE_BASE64_MAP['kieu-nguyet-lam']
      ) {
        resolve(CODEX_IMAGE_BASE64_MAP['kieu-nguyet-lam']);
        return;
      }
      if (norm.includes('ayinviel') && CODEX_IMAGE_BASE64_MAP['ayinviel']) {
        resolve(CODEX_IMAGE_BASE64_MAP['ayinviel']);
        return;
      }
    }

    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        resolve(dataUrl);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      const isNearBlack = (idx: number, threshold = 14) =>
        data[idx] <= threshold &&
        data[idx + 1] <= threshold &&
        data[idx + 2] <= threshold;

      const corners = [
        0,
        (w - 1) * 4,
        (h - 1) * w * 4,
        ((h - 1) * w + (w - 1)) * 4,
      ];

      // Only flood-fill if at least 3 of the 4 corners are pure black
      const blackCornerCount = corners.filter((c) => isNearBlack(c, 12)).length;
      if (blackCornerCount < 3) {
        resolve(dataUrl);
        return;
      }

      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const enqueue = (x: number, y: number) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const pos = y * w + x;
        if (visited[pos]) return;
        const idx = pos * 4;
        if (isNearBlack(idx, 18)) {
          visited[pos] = 1;
          queue[tail++] = pos;
        }
      };

      // Seed from all 4 edges
      for (let x = 0; x < w; x++) {
        enqueue(x, 0);
        enqueue(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        enqueue(0, y);
        enqueue(w - 1, y);
      }

      while (head < tail) {
        const pos = queue[head++];
        const idx = pos * 4;
        data[idx + 3] = 0; // Make transparent

        const x = pos % w;
        const y = (pos - x) / w;
        enqueue(x - 1, y);
        enqueue(x + 1, y);
        enqueue(x, y - 1);
        enqueue(x, y + 1);
      }

      // Soften 1px boundary around removed background to prevent dark halo
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const pos = y * w + x;
          if (visited[pos]) continue;
          const hasTransparentNeighbor =
            visited[pos - 1] ||
            visited[pos + 1] ||
            visited[pos - w] ||
            visited[pos + w];
          if (hasTransparentNeighbor) {
            const idx = pos * 4;
            const maxCh = Math.max(data[idx], data[idx + 1], data[idx + 2]);
            if (maxCh < 45) {
              data[idx + 3] = Math.round((maxCh / 45) * 180);
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      let out = canvas.toDataURL('image/webp', 0.9);
      if (!out.startsWith('data:image/webp')) {
        out = canvas.toDataURL('image/png');
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
