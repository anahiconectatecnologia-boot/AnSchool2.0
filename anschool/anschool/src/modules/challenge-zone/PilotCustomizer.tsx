'use client';

import styles from './challenge.module.css';
import { useGame } from './GameContext';
import AvatarSvg from './avatar/AvatarSvg';
import OptionGroup from './ui/OptionGroup';
import { ACCESSORIES, HAIR_COLORS, HAIR_STYLES, OUTFIT_COLORS, OUTFITS, SKIN_TONES, defaultAvatarLook, type Cosmetic } from './avatar/look';
import { sfx } from './sfx';
import type { Gender } from '@/types/profile';

const BODY: Cosmetic[] = [
  { id: 'mujer', label: '👩 Mujer', lvl: 1 },
  { id: 'hombre', label: '👨 Hombre', lvl: 1 },
  { id: 'neutro', label: '🧑 Neutro', lvl: 1 }
];

export default function PilotCustomizer() {
  const { profile, pilotLevel, setLook, student } = useGame();
  const look = profile.look;

  const pick = (patch: Parameters<typeof setLook>[0]) => {
    if (setLook(patch)) sfx.click();
    else sfx.bad();
  };

  const reset = () => {
    const base = defaultAvatarLook(student.genero);
    setLook(base);
  };

  return (
    <div className={styles.studio}>
      <div className={styles.preview}>
        <AvatarSvg look={look} size={170} label="Tu piloto" />
        <strong>{student.nombre || 'Tu piloto'}</strong>
        <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={reset}>
          Restablecer
        </button>
      </div>
      <div>
        <OptionGroup title="Personaje" list={BODY} value={look.body} level={pilotLevel} onPick={(id) => pick({ body: id as Gender })} />
        <OptionGroup title="Tono de piel" list={SKIN_TONES} value={look.skin} level={pilotLevel} onPick={(id) => pick({ skin: id })} />
        <OptionGroup title="Peinado" list={HAIR_STYLES} value={look.hair} level={pilotLevel} onPick={(id) => pick({ hair: id as typeof look.hair })} />
        <OptionGroup title="Color de cabello" list={HAIR_COLORS} value={look.hairColor} level={pilotLevel} onPick={(id) => pick({ hairColor: id })} />
        <OptionGroup title="Ropa" list={OUTFITS} value={look.outfit} level={pilotLevel} onPick={(id) => pick({ outfit: id as typeof look.outfit })} />
        <OptionGroup title="Color de ropa" list={OUTFIT_COLORS} value={look.outfitColor} level={pilotLevel} onPick={(id) => pick({ outfitColor: id })} />
        <OptionGroup title="Accesorio" list={ACCESSORIES} value={look.accessory} level={pilotLevel} onPick={(id) => pick({ accessory: id as typeof look.accessory })} />
      </div>
    </div>
  );
}
