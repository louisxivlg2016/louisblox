import { WorldPointLight } from './WorldLights';
import { useEffect, useRef, useState } from 'react';
import { FullCharacterGlb } from './FullCharacterGlb';
import { continueChristmasIntro } from '../game/christmasDelivery';
import { useChristmasDeliveryStore } from '../game/christmasDelivery';
import { useGameStore } from '../game/store';
import { Player, PlayerState } from '../game/traits';
import { world } from '../game/world';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { releasePointerForGameplayControls } from '../game/input';
import { translate, useLanguageStore } from '../game/language';
import { CHRISTMAS_SANTA_POSITION } from '../game/christmas';
import { useSeasonalLoading } from '../game/seasonalLoading';
import voiceFr from '../../assets/audio/christmas/santa-intro-fr.mp3';
import voiceEn from '../../assets/audio/christmas/santa-intro-en.mp3';
import voiceEs from '../../assets/audio/christmas/santa-intro-es.mp3';

const voices = { fr: voiceFr, en: voiceEn, es: voiceEs };
const santaMessage = () => translate(
  'Ho ho ho ! Bienvenue dans ma cabane ! Descends au village et livre 10 cadeaux dans les maisons indiquées. Si tu réussis, tu gagneras 15 pièces de Noël. Avec 100 pièces, tu pourras choisir un costume comme le mien ! Appuie sur Continuer quand tu es prêt.',
  'Ho ho ho! Welcome to my cabin! Go down to the village and deliver 10 gifts to the marked houses. If you succeed, you will earn 15 Christmas coins. With 100 coins, you can choose a costume like mine! Press Continue when you are ready.',
  '¡Jo jo jo! ¡Bienvenido a mi cabaña! Baja al pueblo y entrega 10 regalos en las casas indicadas. Si lo consigues, ganarás 15 monedas de Navidad. ¡Con 100 monedas podrás elegir un disfraz como el mío! Pulsa Continuar cuando estés listo.',
);

function CandyCane() {
  return <group position={[-2.5, 20.5, 90]} name="christmas-intro-candy-cane">
    {Array.from({ length: 8 }, (_, index) => <mesh key={index} position={[0, 0.3 + index * 0.45, 0]}>
      <boxGeometry args={[0.34, 0.46, 0.34]} />
      <meshLambertMaterial color={index % 2 === 0 ? '#d72f3d' : '#f8f4e8'} />
    </mesh>)}
    <mesh position={[0.35, 3.75, 0]}><boxGeometry args={[1.05, 0.34, 0.34]} /><meshLambertMaterial color="#d72f3d" /></mesh>
    <mesh position={[0.72, 3.4, 0]}><boxGeometry args={[0.34, 0.75, 0.34]} /><meshLambertMaterial color="#f8f4e8" /></mesh>
  </group>;
}

export function ChristmasIntro() {
  const open = useChristmasDeliveryStore((state) => state.introOpen);
  const loading = useSeasonalLoading((state) => state.loading);
  useEffect(() => {
    if (!open || loading) return;
    releasePointerForGameplayControls();
    useGameStore.setState({ cameraMode: 'first' });
    world.queryFirst(Player)?.set(PlayerState, { yaw: 0, pitch: -0.03, flying: false });
  }, [open, loading]);
  return <>
    <group position={[CHRISTMAS_SANTA_POSITION.x, CHRISTMAS_SANTA_POSITION.y, CHRISTMAS_SANTA_POSITION.z]} rotation={[0, Math.PI, 0]} name="christmas-intro-santa"><FullCharacterGlb outfit="santa" remote moving={false} airborne={false} /></group>
    <WorldPointLight position={[0, 23, 81]} color="#ffe2a6" intensity={12} distance={10} decay={2} />
    <CandyCane />
  </>;
}

export function ChristmasIntroDialog() {
  const open = useChristmasDeliveryStore((state) => state.introOpen);
  const loading = useSeasonalLoading((state) => state.loading);
  const mode = useGameStore((state) => state.mode);
  const language = useLanguageStore((state) => state.language);
  const audio = useRef<HTMLAudioElement>(null);
  const [speaking, setSpeaking] = useState(false);
  const ready = open && !loading;
  useEffect(() => {
    const element = audio.current;
    if (!element || !ready || mode !== 'play') return;
    element.currentTime = 0;
    void element.play().catch(() => setSpeaking(false));
    return () => { element.pause(); element.currentTime = 0; };
  }, [ready, language, mode]);
  if (!ready) return null;
  const replay = () => {
    if (!audio.current) return;
    audio.current.currentTime = 0;
    void audio.current.play().catch(() => setSpeaking(false));
  };
  const proceed = () => {
    audio.current?.pause();
    continueChristmasIntro(world);
  };
  return <aside className="christmas-intro-dialog" role="dialog" aria-modal="true" aria-label={translate('Mission du Père Noël', 'Santa mission', 'Misión de Papá Noel')}>
    <strong>{translate('PÈRE NOËL', 'SANTA CLAUS', 'PAPÁ NOEL')}</strong>
    <p>{santaMessage()}</p>
    <p className="christmas-mission-rules">{translate('Tes 10 cadeaux sont déjà dans la première case. Tu as 5 minutes après Continuer pour descendre à pied et les livrer avec E.', 'Your 10 gifts are already in the first slot. After Continue, you have 5 minutes to walk down and deliver them with E.', 'Tus 10 regalos ya están en la primera casilla. Tras Continuar, tienes 5 minutos para bajar a pie y entregarlos con E.')}</p>
    <audio ref={audio} src={voices[language]} preload="auto" data-santa-voice onPlay={() => setSpeaking(true)} onPause={() => setSpeaking(false)} onEnded={() => setSpeaking(false)} />
    <button type="button" className="secondary-button" data-santa-replay onClick={replay}>{speaking ? translate('Réécouter depuis le début', 'Listen again from the start', 'Escuchar desde el principio') : translate('Écouter le Père Noël', 'Listen to Santa', 'Escuchar a Papá Noel')}</button>
    <button type="button" className="secondary-button" data-christmas-exit onClick={() => { audio.current?.pause(); useMultiplayerStore.getState().setEnabled(false); useChristmasDeliveryStore.getState().setIntroOpen(false); useGameStore.getState().setMode('menu'); }}>{translate('Retour aux modes', 'Back to modes', 'Volver a los modos')}</button>
    <button type="button" className="primary-button" data-christmas-continue onClick={proceed}>{translate('Continuer', 'Continue', 'Continuar')}</button>
  </aside>;
}
