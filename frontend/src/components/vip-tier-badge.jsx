import { Crown, Shield, Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge.jsx'
import { VIP_TIER_LABELS } from '@/lib/domain.js'

const tierMeta = {
  BRONZE: { icon: Shield, label: VIP_TIER_LABELS.BRONZE, className: 'bg-[var(--vip-bronze-soft)] text-[var(--vip-bronze)]' },
  SILVER: { icon: Star, label: VIP_TIER_LABELS.SILVER, className: 'bg-[var(--vip-silver-soft)] text-[var(--vip-silver)]' },
  GOLD: { icon: Crown, label: VIP_TIER_LABELS.GOLD, className: 'bg-[var(--vip-gold-soft)] text-[var(--vip-gold)]' },
  ELITE: { icon: Crown, label: VIP_TIER_LABELS.ELITE, className: 'bg-[var(--vip-elite-soft)] text-[var(--vip-elite)]' },
}

export default function VipTierBadge({ tier }) {
  const meta = tierMeta[tier] || tierMeta.BRONZE
  const Icon = meta.icon
  return (
    <Badge className={meta.className}>
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </Badge>
  )
}
