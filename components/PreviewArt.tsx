/** Decorative portraits only. Approved exercise steps have separate reviewed drawings. */
export function PreviewArt({ slug }: { slug: string }) {
  return (
    <img
      className="preview-art"
      alt=""
      width="512"
      height="384"
      src={"/rooted/" + slug + ".webp"}
      loading="lazy"
      decoding="async"
    />
  );
}
