import { Crown, Shield, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge.jsx'

const tierMeta = {
  BRONZE: { icon: Shield, className: 'bg-[var(--vip-bronze-soft)] text-[var(--vip-bronze)]' },
  SILVER: { icon: Star, className: 'bg-[var(--vip-silver-soft)] text-[var(--vip-silver)]' },
  GOLD: { icon: Crown, className: 'bg-[var(--vip-gold-soft)] text-[var(--vip-gold)]' },
  ELITE: { icon: Crown, className: 'bg-[var(--vip-elite-soft)] text-[var(--vip-elite)]' },
}

export default function VipTierBadge({ tier }) {
  const { t } = useTranslation()
  const meta = tierMeta[tier] || tierMeta.BRONZE
  const Icon = meta.icon
  return (
    <Badge className={meta.className}>
      <Icon className="h-3.5 w-3.5" />
      {t(`domain.vipTier.${tier}`, t('domain.vipTier.BRONZE'))}
    </Badge>
  )
}
