import { put } from '@vercel/blob'
import { withAuth } from '../../../../lib/withAuth.js'
import { jsonError } from '../../../../lib/response.js'

/**
 * POST /api/auctions/upload-image
 *
 * Authenticated. Accepts a multipart/form-data request with a single
 * "image" file field. Uploads it to Vercel Blob (public) and returns
 * the public URL to store in auctions.image_url.
 *
 * Max size: 5 MB. Allowed types: image/jpeg, image/png, image/webp, image/gif.
 */
export const POST = withAuth(async (req) => {
  try {
    const formData = await req.formData()
    const file = formData.get('image')

    if (!file || typeof file === 'string') {
      return jsonError('VALIDATION_ERROR', 'No image file provided', 400)
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(file.type)) {
      return jsonError('VALIDATION_ERROR', 'Only JPEG, PNG, WebP and GIF images are allowed', 400)
    }

    const MAX_SIZE = 5 * 1024 * 1024 // 5 MB
    if (file.size > MAX_SIZE) {
      return jsonError('VALIDATION_ERROR', 'Image must be smaller than 5 MB', 400)
    }

    // Generate a unique filename to avoid collisions
    const ext      = file.name.split('.').pop() || 'jpg'
    const filename = `auctions/${req.user.sub}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

    const blob = await put(filename, file, { access: 'public' })

    return Response.json({ data: { url: blob.url } }, { status: 200 })
  } catch (err) {
    console.error('[upload-image] error:', err?.message)
    return jsonError('UPLOAD_ERROR', 'Image upload failed', 500)
  }
})
