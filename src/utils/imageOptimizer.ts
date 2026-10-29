/**
 * Resize and compress an original image file (e.g. PNG/WebP with transparency)
 * using HTML5 Canvas while preserving 100% of the original artwork, aspect ratio,
 * and alpha transparency channel. No AI alteration or vector redrawing is performed.
 */
export async function optimizeOriginalImageFile(
  file: File,
  options?: {
    maxDimension?: number;
    preferWebp?: boolean;
    quality?: number;
  }
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  originalSizeKB: number;
  optimizedSizeKB: number;
}> {
  const maxDim = options?.maxDimension ?? 512;
  const preferWebp = options?.preferWebp ?? false;
  const quality = options?.quality ?? 0.92;

  const originalSizeKB = Math.round((file.size / 1024) * 10) / 10;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.onload = (ev) => {
      const rawDataUrl = ev.target?.result as string;
      if (!rawDataUrl) {
        reject(new Error('Dữ liệu hình ảnh trống.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Tệp hình ảnh không hợp lệ.'));
      img.onload = () => {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        if (targetWidth > maxDim || targetHeight > maxDim) {
          if (targetWidth >= targetHeight) {
            targetHeight = Math.round((targetHeight * maxDim) / targetWidth);
            targetWidth = maxDim;
          } else {
            targetWidth = Math.round((targetWidth * maxDim) / targetHeight);
            targetHeight = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            dataUrl: rawDataUrl,
            width: targetWidth,
            height: targetHeight,
            originalSizeKB,
            optimizedSizeKB: originalSizeKB,
          });
          return;
        }

        ctx.clearRect(0, 0, targetWidth, targetHeight);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // Preserve transparency: use image/webp if requested and smaller, or image/png
        let outputDataUrl = canvas.toDataURL(
          preferWebp ? 'image/webp' : 'image/png',
          quality
        );

        // If PNG output somehow ended up larger than original and dimensions didn't change, keep original
        if (
          !preferWebp &&
          outputDataUrl.length > rawDataUrl.length &&
          targetWidth === img.naturalWidth &&
          targetHeight === img.naturalHeight
        ) {
          outputDataUrl = rawDataUrl;
        }

        const approxBytes = Math.round((outputDataUrl.length * 3) / 4);
        const optimizedSizeKB = Math.round((approxBytes / 1024) * 10) / 10;

        resolve({
          dataUrl: outputDataUrl,
          width: targetWidth,
          height: targetHeight,
          originalSizeKB,
          optimizedSizeKB,
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function downloadDataUrlAsFile(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
