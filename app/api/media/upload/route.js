import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { getSession } from "@/lib/auth";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const allowedTypes = {
  image: /^image\/(jpeg|png|webp|gif|avif)$/i,
  audio: /^audio\/(mpeg|mp4|wav|ogg|webm|aac|flac)$/i,
  video: /^video\/(mp4|webm|ogg|quicktime)$/i,
};

export async function POST(request) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ message: "Cloudinary is not configured. Add its credentials to the server environment." }, { status: 503 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mediaType = formData.get("mediaType");
    if (!(file instanceof File) || !allowedTypes[mediaType]?.test(file.type)) {
      return NextResponse.json({ message: "Choose a supported image, audio, or video file." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ message: "File must be smaller than 25 MB." }, { status: 400 });
    }

    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
    const bytes = Buffer.from(await file.arrayBuffer());
    const resourceType = mediaType === "image" ? "image" : "video";
    const result = await new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream({
        resource_type: resourceType,
        folder: `lifeatlas/${mediaType}`,
        use_filename: true,
        unique_filename: true,
      }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
      upload.end(bytes);
    });

    return NextResponse.json({
      asset: {
        publicId: result.public_id,
        url: result.url,
        secureUrl: result.secure_url,
        resourceType: mediaType,
        format: result.format,
        fileSize: result.bytes,
        width: result.width || null,
        height: result.height || null,
        duration: result.duration || null,
        uploadedAt: new Date().toISOString(),
      },
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message || "Upload failed." }, { status: 500 });
  }
}
