import exifr from 'exifr';

/**
 * Extract EXIF metadata (especially GPS lat/lng) BEFORE compressing the image,
 * then resize/compress the image to ~1600px long edge for fast mobile upload.
 */
export async function processFieldPhoto(file) {
  let exifMeta = {
    lat: null,
    lng: null,
    make: '',
    model: '',
    dateTimeOriginal: '',
  };

  try {
    const parsed = await exifr.parse(file, {
      gps: true,
      pick: ['Make', 'Model', 'DateTimeOriginal', 'latitude', 'longitude'],
    });
    if (parsed) {
      exifMeta = {
        lat: typeof parsed.latitude === 'number' ? Number(parsed.latitude.toFixed(6)) : null,
        lng: typeof parsed.longitude === 'number' ? Number(parsed.longitude.toFixed(6)) : null,
        make: parsed.Make || '',
        model: parsed.Model || '',
        dateTimeOriginal: parsed.DateTimeOriginal ? String(parsed.DateTimeOriginal) : '',
      };
    }
  } catch {
    // Non-JPEG or stripped EXIF (e.g. screenshot)
  }

  const dataUrl = await compressImageToDataUrl(file, 1600, 0.82);
  return {
    dataUrl,
    exifMeta,
    capturedAt: new Date().toISOString(),
  };
}

function compressImageToDataUrl(file, maxEdge = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          if (width >= height) {
            height = Math.round((height * maxEdge) / width);
            width = maxEdge;
          } else {
            width = Math.round((width * maxEdge) / height);
            height = maxEdge;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
