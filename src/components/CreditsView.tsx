import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';

interface CreditsViewProps {
  onBack: () => void;
}

export function CreditsView({ onBack }: CreditsViewProps) {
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
          <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">CRÉDITOS</h2>
          <p className="text-xs text-slate-400">FUTTGPT 3.0 — Edición Completa</p>
        </div>
      </div>

      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-8 space-y-8">
        <div className="space-y-2">
          <h3 className="font-display text-5xl font-extrabold italic text-white">
            FUTT<span className="text-emerald-400">GPT</span>{' '}
            <span className="text-amber-400">3.0</span>
          </h3>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Videojuego de fútbol arcade 2D construido íntegramente con física de balón en tiempo real, inteligencia artificial para rivales y arqueros, sistema de progresión, tienda de personalización y sonido sintetizado sin dependencias externas.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-white/10 pt-6 text-sm">
          <div className="space-y-1">
            <div className="text-xs text-emerald-400 font-semibold">Motor de Juego y Física 2D</div>
            <div className="text-white font-semibold">HTML5 Canvas 60 FPS</div>
            <p className="text-xs text-slate-400">
              Colisiones elásticas, rebote en postes, redes deformables, cámara dinámica y repeticiones instantáneas.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-emerald-400 font-semibold">Audio y Música Dinámica</div>
            <div className="text-white font-semibold">Web Audio API Procedural</div>
            <p className="text-xs text-slate-400">
              Pistas en bucle, ambiente de estadio, silbatos, disparos, atajadas y celebraciones de gol.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-emerald-400 font-semibold">Modos Incluidos</div>
            <div className="text-white font-semibold">11 Modalidades Jugables</div>
            <p className="text-xs text-slate-400">
              Normal, 10 Goles, Con/Sin Arquero, Extremo 2 Arqueros, Rápido, Torneo, Campeonato, Supervivencia, Desafíos y Entrenamiento.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-emerald-400 font-semibold">Persistencia</div>
            <div className="text-white font-semibold">Guardado Automático Local</div>
            <p className="text-xs text-slate-400">
              Progreso de club, monedas, nivel, misiones diarias, logros y competiciones almacenados en tu dispositivo.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
