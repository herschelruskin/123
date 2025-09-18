import { api } from "encore.dev/api";
import { imagesBucket } from "./storage";
import type { UploadImageResponse } from "./types";

interface UploadImageRequest {
  image: string; // base64 encoded image
  filename: string;
}

// Uploads an image to object storage and returns the public URL.
export const uploadImage = api<UploadImageRequest, UploadImageResponse>(
  { expose: true, method: "POST", path: "/evaluation/upload-image" },
  async (req) => {
    const imageBuffer = Buffer.from(req.image, "base64");
    const timestamp = Date.now();
    const objectName = `${timestamp}-${req.filename}`;
    
    await imagesBucket.upload(objectName, imageBuffer, {
      contentType: "image/jpeg",
    });
    
    const url = imagesBucket.publicUrl(objectName);
    
    return { url };
  }
);
