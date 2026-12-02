import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { uploadTreePhotoToCloudinary, isCloudinaryConfigured } from '@/lib/cloudinary';

export async function POST(request) {
  try {
    const { errorResponse } = await requireAuth({ requireApproved: true });
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { imageDataUrl, folder } = body;

    if (!imageDataUrl || typeof imageDataUrl !== 'string') {
      return NextResponse.json({ error: 'Image data is required.' }, { status: 400 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          error:
            'Cloudinary environment variables are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
        },
        { status: 503 }
      );
    }

    const uploaded = await uploadTreePhotoToCloudinary(
      imageDataUrl,
      folder || 'mother_tree_seed/trees'
    );
    return NextResponse.json(uploaded);
  } catch (err) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: err.message || 'Image upload failed.' }, { status: 500 });
  }
}
