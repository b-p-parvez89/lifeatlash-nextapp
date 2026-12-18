"use client";

import { useEffect, useRef } from "react";

const enabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === "true";
const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT;

export default function AdSenseSlot() {
  const adRef = useRef(null);

  useEffect(() => {
    if (!enabled || !client || !slot || !adRef.current) return;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.push({});
  }, []);

  if (!enabled || !client || !slot) return null;

  return (
    <div className="public-ad-slot" aria-label="Advertisement">
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
