import { useState } from 'react';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="w-9 h-9 rounded-lg bg-[#FFFDF9] flex items-center justify-center shrink-0 overflow-hidden border border-white/15 shadow-sm">
        {!imgFailed ? (
          <img
            src="/logo.png"
            alt="Legendary One"
            className="w-7 h-7 object-contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="text-xs font-bold text-[#232A19] tracking-tight">LEO</span>
        )}
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-display text-[15px] font-semibold text-[#FFFDF9] truncate">
            LEO Poultry360
          </div>
          <div className="text-[10px] text-[#E5A23C] tracking-wide uppercase truncate">
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
