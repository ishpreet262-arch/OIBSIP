import type { Ingredient } from '../types';

export function IngredientIcon({ imageKey, category }: { imageKey: string; category: string }) {
  if (category === 'base') {
    const rimColor =
      imageKey.includes('wheat')
        ? '#A16207'
        : imageKey.includes('gf')
        ? '#CA8A04'
        : imageKey.includes('burst')
        ? '#D97706'
        : '#D6A760';
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill={rimColor} />
        <circle cx="32" cy="32" r="20" fill="#FDE68A" opacity="0.7" />
        {imageKey.includes('burst') && (
          <circle cx="32" cy="32" r="23" fill="none" stroke="#F59E0B" strokeWidth="3" strokeDasharray="4 3" />
        )}
        {imageKey.includes('thin') && (
          <circle cx="32" cy="32" r="25" fill="none" stroke="#92400E" strokeWidth="1.5" />
        )}
      </svg>
    );
  }

  if (category === 'sauce') {
    const sauceColor =
      imageKey.includes('alfredo')
        ? '#F5E6C4'
        : imageKey.includes('pesto')
        ? '#3F7D20'
        : imageKey.includes('bbq')
        ? '#7C2D12'
        : imageKey.includes('arrabbiata')
        ? '#991B1B'
        : '#C83222';
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="#F5F2EC" stroke="#E7E5E4" strokeWidth="2" />
        <circle cx="32" cy="32" r="18" fill={sauceColor} />
        <path
          d="M24 28 C28 24, 36 24, 40 29"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
          opacity="0.45"
        />
      </svg>
    );
  }

  if (category === 'cheese') {
    const cheeseColor =
      imageKey.includes('cheddar')
        ? '#F59E0B'
        : imageKey.includes('fontina')
        ? '#FDE047'
        : imageKey.includes('vegan')
        ? '#FEF9C3'
        : '#FFFBEB';
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
        <path
          d="M12 44 L32 16 L52 44 Z"
          fill={cheeseColor}
          stroke="#D97706"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="30" cy="34" r="3" fill="#F59E0B" opacity="0.55" />
        <circle cx="38" cy="38" r="2.5" fill="#F59E0B" opacity="0.55" />
      </svg>
    );
  }

  // Vegetables
  const vegFill = imageKey.includes('pepper')
    ? '#DC2626'
    : imageKey.includes('mushroom')
    ? '#78716C'
    : imageKey.includes('olive')
    ? '#292524'
    : imageKey.includes('jalapeno')
    ? '#15803D'
    : imageKey.includes('onion')
    ? '#9333EA'
    : imageKey.includes('spinach')
    ? '#166534'
    : '#EAB308';

  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
      <circle cx="24" cy="28" r="9" fill={vegFill} opacity="0.9" />
      <circle cx="40" cy="34" r="8" fill={vegFill} opacity="0.75" />
      <circle cx="30" cy="42" r="7" fill={vegFill} opacity="0.85" />
    </svg>
  );
}

export function CustomPizzaPreview({
  base,
  sauce,
  cheese,
  vegetables,
}: {
  base: Ingredient | null;
  sauce: Ingredient | null;
  cheese: Ingredient | null;
  vegetables: Ingredient[];
}) {
  const crustColor = base?.imageKey.includes('wheat')
    ? '#A16207'
    : base?.imageKey.includes('gf')
    ? '#CA8A04'
    : '#D6A760';

  const sauceColor = !sauce
    ? 'transparent'
    : sauce.imageKey.includes('alfredo')
    ? '#F3E5C0'
    : sauce.imageKey.includes('pesto')
    ? '#3F7D20'
    : sauce.imageKey.includes('bbq')
    ? '#7C2D12'
    : sauce.imageKey.includes('arrabbiata')
    ? '#991B1B'
    : '#C83222';

  const cheeseColor = !cheese
    ? 'transparent'
    : cheese.imageKey.includes('cheddar')
    ? '#FBBF24'
    : cheese.imageKey.includes('fontina')
    ? '#FDE047'
    : '#FEF3C7';

  return (
    <div className="relative flex items-center justify-center py-4">
      <svg viewBox="0 0 240 240" className="w-52 h-52 drop-shadow-md" role="img" aria-label="Live custom pizza preview">
        {/* Wood peel background */}
        <circle cx="120" cy="120" r="112" fill="#E7DFD1" stroke="#D6CFC2" strokeWidth="2" />

        {/* Crust */}
        <circle
          cx="120"
          cy="120"
          r="96"
          fill={base ? crustColor : '#EFECE6'}
          stroke={base ? '#92400E' : '#D6D3D1'}
          strokeWidth="2"
        />
        <circle cx="120" cy="120" r="82" fill="#FDE68A" opacity={base ? 0.4 : 0.2} />

        {/* Sauce layer */}
        {sauce && <circle cx="120" cy="120" r="78" fill={sauceColor} opacity="0.92" />}

        {/* Cheese medallions */}
        {cheese && (
          <g opacity="0.92">
            <circle cx="92" cy="86" r="18" fill={cheeseColor} />
            <circle cx="145" cy="90" r="17" fill={cheeseColor} />
            <circle cx="120" cy="122" r="22" fill={cheeseColor} />
            <circle cx="88" cy="144" r="16" fill={cheeseColor} />
            <circle cx="148" cy="146" r="18" fill={cheeseColor} />
            <circle cx="118" cy="162" r="15" fill={cheeseColor} />
          </g>
        )}

        {/* Vegetables scattered dynamically */}
        {vegetables.map((veg, idx) => {
          const fill = veg.imageKey.includes('pepper')
            ? '#DC2626'
            : veg.imageKey.includes('mushroom')
            ? '#57534E'
            : veg.imageKey.includes('olive')
            ? '#1C1917'
            : veg.imageKey.includes('jalapeno')
            ? '#15803D'
            : veg.imageKey.includes('onion')
            ? '#7E22CE'
            : veg.imageKey.includes('spinach')
            ? '#166534'
            : '#EAB308';
          const angle = idx * 1.1;
          const spots = [0, 1, 2, 3].map((k) => {
            const a = angle + k * 1.57;
            const r = 28 + ((idx * 13 + k * 17) % 36);
            return { x: 120 + Math.cos(a) * r, y: 120 + Math.sin(a) * r };
          });
          return (
            <g key={veg._id}>
              {spots.map((pt, sIdx) => (
                <circle key={sIdx} cx={pt.x} cy={pt.y} r="5.5" fill={fill} stroke="#FAF8F5" strokeWidth="1" />
              ))}
            </g>
          );
        })}

        {/* Subtle slice guide lines */}
        <line x1="120" y1="24" x2="120" y2="216" stroke="#1C1917" strokeWidth="0.6" opacity="0.15" />
        <line x1="24" y1="120" x2="216" y2="120" stroke="#1C1917" strokeWidth="0.6" opacity="0.15" />
      </svg>
    </div>
  );
}
