'use client';

import styles from './challenge.module.css';
import { useGame } from './GameContext';
import CarSvg from './avatar/CarSvg';
import OptionGroup from './ui/OptionGroup';
import { CAR_COLORS, DECALS, DECAL_COLORS, DEFAULT_CAR_LOOK, SPOILERS, WHEELS } from './avatar/look';
import { sfx } from './sfx';

export default function CarCustomizer() {
  const { profile, pilotLevel, setCarLook } = useGame();
  const look = profile.carLook;

  const pick = (patch: Parameters<typeof setCarLook>[0]) => {
    if (setCarLook(patch)) sfx.click();
    else sfx.bad();
  };

  return (
    <div className={styles.studio}>
      <div className={styles.preview}>
        <CarSvg look={look} size={190} />
        <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setCarLook(DEFAULT_CAR_LOOK)}>
          Restablecer
        </button>
      </div>
      <div>
        <OptionGroup title="Color de pintura" list={CAR_COLORS} value={look.color} level={pilotLevel} onPick={(id) => pick({ color: id })} />
        <OptionGroup title="Calcomanía" list={DECALS} value={look.decal} level={pilotLevel} onPick={(id) => pick({ decal: id as typeof look.decal })} />
        <OptionGroup title="Color de calcomanía" list={DECAL_COLORS} value={look.decalColor} level={pilotLevel} onPick={(id) => pick({ decalColor: id })} />
        <OptionGroup title="Rines" list={WHEELS} value={look.wheels} level={pilotLevel} onPick={(id) => pick({ wheels: id })} />
        <OptionGroup title="Alerón" list={SPOILERS} value={look.spoiler} level={pilotLevel} onPick={(id) => pick({ spoiler: id as typeof look.spoiler })} />
      </div>
    </div>
  );
}
