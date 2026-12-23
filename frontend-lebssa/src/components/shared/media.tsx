import Image from "next/image";
import { cn } from "@/lib/utils";

export interface MediaImageProps {
  src: string | null | undefined;
  alt: string;
  /** Attribut `sizes` transmis à next/image (obligatoire pour un rendu optimal). */
  sizes: string;
  priority?: boolean;
  className?: string;
  quality?: number;
}

/**
 * Image produit (Cloudinary). Sans source, un aplat papier tient le cadre :
 * aucun décalage de mise en page, aucun visuel inventé.
 */
export function MediaImage({ src, alt, sizes, priority, className, quality = 85 }: MediaImageProps) {
  if (!src) {
    return (
      <div
        aria-hidden="true"
        className={cn("absolute inset-0 bg-paper", className)}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      quality={quality}
      className={cn("object-contain object-center", className)}
    />
  );
}
