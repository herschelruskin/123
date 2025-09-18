import { api } from "encore.dev/api";
import { documentsBucket } from "./storage";
import type { UploadDocumentResponse } from "./types";

interface UploadDocumentRequest {
  document: string; // base64 encoded document
  filename: string;
}

// Uploads a document to object storage and returns the public URL.
export const uploadDocument = api<UploadDocumentRequest, UploadDocumentResponse>(
  { expose: true, method: "POST", path: "/classroom/upload-document" },
  async (req) => {
    const documentBuffer = Buffer.from(req.document, "base64");
    const timestamp = Date.now();
    const objectName = `${timestamp}-${req.filename}`;
    
    // Determine content type based on file extension
    let contentType = "application/octet-stream";
    const extension = req.filename.toLowerCase().split('.').pop();
    
    switch (extension) {
      case 'pdf':
        contentType = "application/pdf";
        break;
      case 'doc':
        contentType = "application/msword";
        break;
      case 'docx':
        contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        break;
      case 'txt':
        contentType = "text/plain";
        break;
      case 'jpg':
      case 'jpeg':
        contentType = "image/jpeg";
        break;
      case 'png':
        contentType = "image/png";
        break;
      case 'gif':
        contentType = "image/gif";
        break;
      case 'webp':
        contentType = "image/webp";
        break;
    }
    
    await documentsBucket.upload(objectName, documentBuffer, {
      contentType,
    });
    
    const url = documentsBucket.publicUrl(objectName);
    
    return { url };
  }
);
