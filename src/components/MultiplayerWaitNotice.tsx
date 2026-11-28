import { useEffect, useState } from 'react';
import { translate } from '../game/language';

export function MultiplayerWaitNotice({ active }: { active: boolean }) {
  const [since, setSince] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) {
      setSince(null);
      setElapsed(0);
      return;
    }
    const started = Date.now();
    setSince(started);
    const update = () => setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [active]);
  if (!active || since === null) return null;
  const remaining = Math.max(0, 60 - elapsed);
  return (
    <div className="battle-team-picker multiplayer-wait-notice" role="status" data-waiting-players>
      <strong>{translate('En attente d’un autre joueur', 'Waiting for another player')}</strong>
      <span>{remaining > 0 ? translate(`Rejoins la salle · ${remaining} s`, `Join the lobby · ${remaining} s`) : translate(`Attente illimitée · +${elapsed - 60} s`, `Waiting indefinitely · +${elapsed - 60} s`)}</span>
    </div>
  );
}
