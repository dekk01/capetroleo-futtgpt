import { AlertTriangle, ArrowLeft, Maximize2, Minimize2, RotateCcw, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { createInitialChampionship, createInitialTournament } from '../storage/saveManager';
import { ControlScheme, GameSettings, GraphicsQuality, SaveData } from '../types/game';

interface SettingsViewProps {
  save: SaveData;
  onUpdateSave: (next: SaveData) => void;
  onResetAll: () => void;
  onBack: () => void;
}

export function SettingsView({ save, onUpdateSave, onResetAll, onBack }: SettingsViewProps) {
  const [confirmErase, setConfirmErase] = useState(false);
  const [confirmCompReset, setConfirmCompReset] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(!!document.fullscreenElement);
  const [notice, setNotice] = useState<string | null>(null);

  const updateSettings = (patch: Partial<GameSettings>) => {
    const nextSettings = { ...save.settings, ...patch };
    soundEngine.updateSettings(nextSettings);
    onUpdateSave({
      ...save,
      settings: nextSettings,
    });
  };

  const toggleFullscreen = async () => {
    soundEngine.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setNotice('El navegador no permitió cambiar a pantalla completa en este entorno.');
      setTimeout(() => setNotice(null), 2600);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen w-full max-w-4xl mx-auto px-6 py-6 md:px-10 space-y-6"
    >
      <div className="flex items-center gap-4 border-b border-white/10 pb-4">
        <button
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 border border-white/10 hover:border-white/25 text-slate-200 text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menú</span>
        </button>
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">CONFIGURACIÓN</h2>
          <p className="text-xs text-slate-400">Ajusta audio, pantalla, calidad gráfica, controles y guardado</p>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-sm text-amber-300">
          {notice}
        </div>
      )}

      {/* Audio & Music */}
      <section className="bg-slate-900/80 border border-white/10 rounded-2xl p-6 space-y-5">
        <h3 className="font-display text-xl font-bold text-white">AUDIO Y MÚSICA</h3>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">Música de Fondo</div>
            <div className="text-xs text-slate-400">Activa o silencia la música del menú y los partidos</div>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              updateSettings({ musicEnabled: !save.settings.musicEnabled });
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
              save.settings.musicEnabled
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-slate-950 border-white/15 text-slate-400'
            }`}
          >
            {save.settings.musicEnabled ? 'Activada' : 'Desactivada'}
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Volumen de Música</span>
            <span className="font-mono-num text-emerald-400">
              {Math.round(save.settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.musicVolume}
            onChange={(e) => updateSettings({ musicVolume: parseFloat(e.target.value) })}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Volumen de Efectos y Estadio</span>
            <span className="font-mono-num text-emerald-400">
              {Math.round(save.settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.sfxVolume}
            onChange={(e) => updateSettings({ sfxVolume: parseFloat(e.target.value) })}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>
      </section>

      {/* Video & Controls */}
      <section className="bg-slate-900/80 border border-white/10 rounded-2xl p-6 space-y-5">
        <h3 className="font-display text-xl font-bold text-white">PANTALLA, GRÁFICOS Y CONTROLES</h3>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">Pantalla Completa</div>
            <div className="text-xs text-slate-400">Expande el juego a toda la pantalla</div>
          </div>
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-950 border border-white/15 hover:border-emerald-400/50 text-xs font-semibold text-white cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span>{isFullscreen ? 'Salir de Pantalla Completa' : 'Activar Pantalla Completa'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300 block">Calidad Gráfica</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'low', label: 'Baja (Máx. FPS)' },
                { id: 'medium', label: 'Media' },
                { id: 'high', label: 'Alta (Iluminación + Público)' },
              ] as { id: GraphicsQuality; label: string }[]
            ).map((q) => (
              <button
                key={q.id}
                onClick={() => {
                  soundEngine.playClick();
                  updateSettings({ graphicsQuality: q.id });
                }}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  save.settings.graphicsQuality === q.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-950 border-white/10 text-slate-300'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300 block">Esquema de Controles</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'both', label: 'WASD + Flechas' },
                { id: 'wasd', label: 'Solo WASD' },
                { id: 'arrows', label: 'Solo Flechas' },
              ] as { id: ControlScheme; label: string }[]
            ).map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  soundEngine.playClick();
                  updateSettings({ controls: c.id });
                }}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  save.settings.controls === c.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-950 border-white/10 text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">
            Disparo: Barra Espaciadora · Sprint: Shift
          </p>
        </div>
      </section>

      {/* Save Management */}
      <section className="bg-slate-900/80 border border-white/10 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-xl font-bold text-white">DATOS Y PARTIDA GUARDADA</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              setConfirmCompReset(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-950 border border-white/15 hover:border-amber-400/50 text-xs font-semibold text-amber-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar Torneo / Campeonato Actual</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setConfirmErase(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 hover:bg-rose-900/60 text-xs font-semibold text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Borrar Todo el Progreso</span>
          </button>
        </div>
      </section>

      {/* Confirmation Modals */}
      {confirmCompReset && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3 text-amber-400">
              <RotateCcw className="w-6 h-6" />
              <h4 className="font-display text-2xl font-bold text-white">¿Reiniciar competiciones?</h4>
            </div>
            <p className="text-sm text-slate-300">
              Se reiniciarán el Torneo eliminatorio y el Campeonato de liga actuales. Tus monedas, compras, mejoras y estadísticas no se perderán.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmCompReset(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onUpdateSave({
                    ...save,
                    tournament: createInitialTournament(),
                    championship: createInitialChampionship(),
                  });
                  setConfirmCompReset(false);
                  setNotice('Torneo y Campeonato reiniciados correctamente.');
                  setTimeout(() => setNotice(null), 2400);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Confirmar Reinicio
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmErase && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-6 h-6" />
              <h4 className="font-display text-2xl font-bold text-white">¿Borrar todo el progreso?</h4>
            </div>
            <p className="text-sm text-slate-300">
              Esta acción eliminará permanentemente tus monedas, artículos desbloqueados, mejoras, nivel, récords y estadísticas. No se puede deshacer.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmErase(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  soundEngine.playError();
                  onResetAll();
                  setConfirmErase(false);
                  setNotice('Progreso borrado. Se inició una nueva carrera.');
                  setTimeout(() => setNotice(null), 2500);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Sí, Borrar Progreso
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
