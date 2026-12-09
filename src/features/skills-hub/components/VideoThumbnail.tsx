import Image from "next/image";

export function VideoThumbnail({ videoId }: { videoId: string }) {
 return (
  <span className="relative block aspect-video w-full overflow-hidden rounded-lg bg-surface-muted">
   <Image
    src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
    alt=""
    fill
    unoptimized
    sizes="(min-width: 1024px) 18rem, (min-width: 640px) 50vw, 100vw"
    className="object-cover"
   />
  </span>
 );
}
