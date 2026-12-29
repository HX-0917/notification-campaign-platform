import { useState } from 'react';
import { Building2 } from 'lucide-react';

const marks: Record<string, { src: string; name: string }> = {
  'tenant-maybank-01': { src: '/tenant-logos/maybank.svg', name: 'Maybank' },
  'tenant-airasia-02': { src: '/tenant-logos/airasia.svg', name: 'AirAsia' },
  'tenant-grab-03': { src: '/tenant-logos/grab.svg', name: 'Grab' },
  'tenant-shopee-04': { src: '/tenant-logos/shopee.svg', name: 'Shopee MY' },
  'tenant-cimb-05': { src: '/tenant-logos/cimb.svg', name: 'CIMB Bank' },
  'tenant-quota-exceeded': { src: '/tenant-logos/tng.svg', name: 'Touch n Go eWallet' }
};

export function TenantMark({ tenantId }: { tenantId: string }) {
  const mark = marks[tenantId];
  const [failed, setFailed] = useState(false);
  return <span className="tenant-mark" aria-hidden="true">
    {mark && !failed
      ? <img src={mark.src} alt="" onError={() => setFailed(true)} />
      : <Building2 size={22} className="text-[#6c4cf6]" />}
  </span>;
}
