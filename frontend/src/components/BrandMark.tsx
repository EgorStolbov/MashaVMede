type BrandMarkProps = {
  size?: number;
  className?: string;
  alt?: string;
};

/** Site logo (generated mashavmede icon with M + stethoscope). */
export function BrandMark({ size = 42, className = "", alt = "mashavmede.ru" }: BrandMarkProps) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icon-192.png`}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`brand-mark-img${className ? ` ${className}` : ""}`}
      draggable={false}
    />
  );
}
