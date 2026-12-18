import { profileService } from "@/services";

/** Profile picture, or the first letter of the name when there is none. */
export default function Avatar({
  name,
  picture,
  className = "h-10 w-10",
}: {
  name: string;
  picture?: string | null;
  className?: string;
}) {
  const shape = `${className} shrink-0 rounded-full`;
  if (picture) {
    // Small, already resized, and needs the login cookie.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={profileService.pictureUrl(picture)} alt={name} className={`${shape} object-cover`} />;
  }
  return (
    <span aria-hidden className={`${shape} inline-flex items-center justify-center bg-emerald-100 font-bold text-emerald-800`}>
      {name.charAt(0).toUpperCase() || "U"}
    </span>
  );
}
