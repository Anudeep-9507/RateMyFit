import type { Photo } from "@/lib/types";

/** Two pre-made sizes with an inline blur, so there is never an empty frame or a layout shift. */
export function PhotoImage({ photo, alt, eager, className = "", sizes = "(min-width: 768px) 30rem, 100vw" }: {
  photo: Photo; alt: string; eager?: boolean; className?: string; sizes?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- sizes are generated at upload, so the image optimizer would only add cost
    <img
      src={`/photo/${photo.id}/1080`}
      srcSet={`/photo/${photo.id}/480 480w, /photo/${photo.id}/1080 1080w`}
      sizes={sizes}
      width={photo.w}
      height={photo.h}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      draggable={false}
      style={{ backgroundImage: `url(${photo.blur})`, backgroundSize: "cover", backgroundPosition: "center" }}
      className={`size-full object-cover ${className}`}
    />
  );
}
