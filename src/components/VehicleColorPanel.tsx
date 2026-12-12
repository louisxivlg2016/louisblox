import { world } from '../game/world';
import { Player, PlayerMount, Vehicle } from '../game/traits';
import { syncVehicleMotion } from '../game/vehicleSync';
import { requestPlay } from '../game/input';
import { translate } from '../game/language';

const colors = [
  ['Blanc', '#f4f4f4', 'White', 'Blanco'],
  ['Orange', '#e88422', 'Orange', 'Naranja'],
  ['Magenta', '#b54bb4', 'Magenta', 'Magenta'],
  ['Bleu clair', '#56a7dd', 'Light blue', 'Azul claro'],
  ['Jaune', '#e5c92c', 'Yellow', 'Amarillo'],
  ['Lime', '#67b83c', 'Lime', 'Lima'],
  ['Rose', '#e68ea3', 'Pink', 'Rosa'],
  ['Gris', '#555b60', 'Gray', 'Gris'],
  ['Gris clair', '#9aa3a5', 'Light gray', 'Gris claro'],
  ['Cyan', '#2c9aa0', 'Cyan', 'Cian'],
  ['Violet', '#743ba5', 'Purple', 'Morado'],
  ['Bleu roi', '#374ca5', 'Royal blue', 'Azul rey'],
  ['Marron', '#79523a', 'Brown', 'Marrón'],
  ['Vert', '#3f7c3a', 'Green', 'Verde'],
  ['Rouge', '#b83935', 'Red', 'Rojo'],
  ['Noir', '#25282b', 'Black', 'Negro'],
] as const;

export function VehicleColorPanel({ onClose }: { onClose: () => void }) {
  const vehicle = world.queryFirst(Player)?.get(PlayerMount)?.vehicle;
  if (!vehicle) return null;
  const current = vehicle.get(Vehicle)?.color;
  const choose = (color: string) => {
    vehicle.set(Vehicle, { color });
    syncVehicleMotion(world, vehicle, true);
  };
  const close = () => {
    onClose();
    void requestPlay();
  };
  return <div className="menu-backdrop vehicle-color-backdrop">
    <section className="menu-panel vehicle-color-panel" role="dialog" aria-modal="true" aria-label={translate('Couleur de la voiture', 'Car color', 'Color del coche')}>
      <button type="button" className="secondary-button vehicle-color-close" onClick={close}>{translate('Fermer', 'Close', 'Cerrar')}</button>
      <h2>{translate('Couleur de la voiture', 'Car color', 'Color del coche')}</h2>
      <button type="button" className="secondary-button" onClick={() => choose(current?.toLowerCase() === '#347cd0' ? '#347cd0' : '#d63935')}>{translate('Couleurs d’origine', 'Original colors', 'Colores originales')}</button>
      <div className="vehicle-color-grid">
        {colors.map(([name, color, english, spanish]) => <button key={color} type="button" className={`vehicle-color-swatch ${current?.toLowerCase() === color ? 'active' : ''}`} style={{ backgroundColor: color }} aria-label={translate(name, english, spanish)} aria-pressed={current?.toLowerCase() === color} onClick={() => choose(color)} />)}
      </div>
    </section>
  </div>;
}
