import { useState, useEffect } from 'react';
import {
  Coffee,
  CupSoda,
  Cookie,
  Milk,
  Sparkles,
  UtensilsCrossed,
  ShoppingBag,
} from 'lucide-react';
import { resolveImageUrl } from '../utils/image';

function getVisualTheme(product) {
  const sku = String(product?.sku || '').toUpperCase();
  const cat = String(product?.category?.name || '').toLowerCase();

  if (sku.startsWith('NUOC') || cat.includes('uống') || cat.includes('nước')) {
    const isCoffee = String(product?.name || '').toLowerCase().includes('cà phê');
    return {
      bg: 'from-[#FFE0C2] via-[#FFD1A8] to-[#F8B785]',
      accent: 'text-[#8C3F19]',
      badgeBg: 'bg-white/75 text-[#8C3F19]',
      Icon: isCoffee ? Coffee : CupSoda,
    };
  }
  if (sku.startsWith('TPK') || cat.includes('thực phẩm') || cat.includes('mì')) {
    return {
      bg: 'from-[#F1E6D6] via-[#E8D8C3] to-[#DCC6AA]',
      accent: 'text-[#5C4327]',
      badgeBg: 'bg-white/75 text-[#5C4327]',
      Icon: UtensilsCrossed,
    };
  }
  if (sku.startsWith('BANH') || cat.includes('bánh') || cat.includes('kẹo')) {
    return {
      bg: 'from-[#F4E3D7] via-[#ECCEB9] to-[#E2B79B]',
      accent: 'text-[#6B3B22]',
      badgeBg: 'bg-white/75 text-[#6B3B22]',
      Icon: Cookie,
    };
  }
  if (sku.startsWith('SUA') || cat.includes('sữa')) {
    return {
      bg: 'from-[#DCE7D7] via-[#C8DBC1] to-[#B4CEA9]',
      accent: 'text-[#23472B]',
      badgeBg: 'bg-white/75 text-[#23472B]',
      Icon: Milk,
    };
  }
  if (sku.startsWith('HMP') || cat.includes('hóa mỹ') || cat.includes('gia dụng')) {
    return {
      bg: 'from-[#DCEAE7] via-[#C5DDD7] to-[#AED0C7]',
      accent: 'text-[#184B45]',
      badgeBg: 'bg-white/75 text-[#184B45]',
      Icon: Sparkles,
    };
  }
  return {
    bg: 'from-[#E9EDE6] via-[#DCE4D7] to-[#CBD7C4]',
    accent: 'text-[#1E442F]',
    badgeBg: 'bg-white/75 text-[#1E442F]',
    Icon: ShoppingBag,
  };
}

export default function ShopProductVisual({ product, size = 'card' }) {
  const { bg, accent, badgeBg, Icon } = getVisualTheme(product);
  const src = resolveImageUrl(product?.imageUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showRealImg = Boolean(src) && !imgFailed;

  if (size === 'thumb') {
    if (showRealImg) {
      return (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1">
          <img
            src={src}
            alt={product?.name || 'Sản phẩm'}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        </div>
      );
    }
    return (
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${bg}`}
      >
        <Icon className={`h-5 w-5 ${accent}`} strokeWidth={1.7} />
      </div>
    );
  }

  if (size === 'pos') {
    if (showRealImg) {
      return (
        <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200/80 bg-white p-1">
          <img
            src={src}
            alt={product?.name || 'Sản phẩm'}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        </div>
      );
    }
    return (
      <div
        className={`flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${bg}`}
      >
        <Icon className={`h-6 w-6 ${accent}`} strokeWidth={1.6} />
      </div>
    );
  }

  if (size === 'detail') {
    if (showRealImg) {
      return (
        <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E9E7DF] bg-white p-6">
          <img
            src={src}
            alt={product?.name || 'Sản phẩm'}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        </div>
      );
    }
    return (
      <div
        className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${bg} p-8`}
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/30 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-black/5 blur-2xl" />
        <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl bg-white/85 shadow-sm backdrop-blur-xs">
          <Icon className={`h-14 w-14 ${accent}`} strokeWidth={1.5} />
        </div>
        <span
          className={`relative mt-5 rounded-full px-3 py-1 font-mono text-xs font-semibold tracking-wide ${badgeBg}`}
        >
          {product?.sku}
        </span>
      </div>
    );
  }

  if (showRealImg) {
    return (
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-[#EFECE4] bg-white p-3">
        <img
          src={src}
          alt={product?.name || 'Sản phẩm'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${bg} p-4`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/30 blur-xl" />
      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 shadow-xs transition-transform duration-200 group-hover:scale-105">
        <Icon className={`h-8 w-8 ${accent}`} strokeWidth={1.6} />
      </div>
      <span
        className={`relative mt-3 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${badgeBg}`}
      >
        {product?.sku}
      </span>
    </div>
  );
}
