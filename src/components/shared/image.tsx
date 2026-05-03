import { Image as RawImage, type WrapperImageProps } from "@/components/ui/image";

import { env } from "../../lib/env";

export function Image(props: WrapperImageProps) {
  return (
    <RawImage
      {...props}
      imgProxyBaseUrl={env.VITE_IMGPROXY_URL}
      siteBaseUrl={env.VITE_BASE_URL}
    />
  );
}
