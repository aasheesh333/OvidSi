// Opening a picture and packing it as WebP, with what the browser itself brings.

const blobOf = (bytes, type) => new Blob([bytes], { type });

export const codec = {
  /** { width, height }, or null when the browser cannot open the picture. */
  async size(bytes, type) {
    try {
      const bitmap = await createImageBitmap(blobOf(bytes, type));
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    } catch {
      return null;
    }
  },
  /** The picture as WebP in this size, or null when this browser cannot make WebP. quality: 0 to 1. */
  async webp(bytes, type, { width, height, quality }) {
    const bitmap = await createImageBitmap(blobOf(bytes, type), { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise((done) => { canvas.toBlob(done, 'image/webp', quality); });
    return blob?.type === 'image/webp' ? new Uint8Array(await blob.arrayBuffer()) : null;
  },
};

/** A picture as an address that carries the picture itself, for a frame that may not ask any server. */
export const dataUrl = (bytes, type) => new Promise((done, failed) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result);
  reader.onerror = () => failed(reader.error);
  reader.readAsDataURL(blobOf(bytes, type));
});
