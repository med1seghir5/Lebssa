// Capture des appels Cloudinary pour les tests : remplace `cloudinary.uploader.upload` / `destroy`.
import { cloudinary } from "../../src/integrations/cloudinary";

export interface CapturedUpload {
  dataUri: string;
  options: unknown;
}

export function captureCloudinary(options: { failUpload?: boolean } = {}): {
  uploads: CapturedUpload[];
  destroyed: string[];
  restore: () => void;
} {
  const uploader = cloudinary.uploader as unknown as {
    upload: (
      data: string,
      options: unknown,
    ) => Promise<{ public_id: string; secure_url: string }>;
    destroy: (publicId: string, options?: unknown) => Promise<{ result: string }>;
  };
  const originalUpload = uploader.upload;
  const originalDestroy = uploader.destroy;
  const uploads: CapturedUpload[] = [];
  const destroyed: string[] = [];

  uploader.upload = async (dataUri, uploadOptions) => {
    if (options.failUpload) {
      throw new Error("cloudinary unavailable");
    }
    uploads.push({ dataUri, options: uploadOptions });
    const id = `cloudinary-public-${uploads.length}`;
    return {
      public_id: id,
      secure_url: `https://res.cloudinary.com/test-cloud/image/upload/${id}.png`,
    };
  };

  uploader.destroy = async (publicId) => {
    destroyed.push(publicId);
    return { result: "ok" };
  };

  return {
    uploads,
    destroyed,
    restore: () => {
      uploader.upload = originalUpload;
      uploader.destroy = originalDestroy;
    },
  };
}
