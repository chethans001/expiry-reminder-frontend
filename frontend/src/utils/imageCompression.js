const COMPRESSIBLE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Compresses and resizes a product image on the client (max 1200px, quality ~0.82)
 * before upload. Falls back safely to the original file if unsupported or larger.
 */
export async function compressProductImage(file, { maxDimension = 1200, quality = 0.82 } = {}) {
  if (!file || typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  const mime = (file.type || '').toLowerCase();
  if (!COMPRESSIBLE_TYPES.includes(mime)) {
    return file;
  }

  let objectUrl = '';
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = objectUrl;
    });

    const { naturalWidth: width, naturalHeight: height } = img;
    if (!width || !height) return file;

    // Skip small images already within bounds
    if (width <= maxDimension && height <= maxDimension && file.size <= 150 * 1024) {
      return file;
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Use WebP when supported for PNG/WebP, otherwise JPEG
    const outputType = mime === 'image/png' || mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, quality));
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const ext = outputType === 'image/webp' ? 'webp' : 'jpg';
    const baseName = (file.name || 'product').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.${ext}`, {
      type: outputType,
      lastModified: Date.now()
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
