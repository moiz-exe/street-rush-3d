import { HelpCircle, Info, Keyboard, Smartphone, X } from 'lucide-react';

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to Play"
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#0a0f1e] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#00d4ff]" />
            <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
              How to Play
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close How to Play"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto sr-scroll space-y-5 text-sm text-slate-300">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#0e1526] border border-slate-800 p-4">
              <div className="flex items-center gap-2 font-display font-bold text-white uppercase text-xs tracking-wider mb-3">
                <Keyboard className="w-4 h-4 text-[#00d4ff]" /> Desktop Controls
              </div>
              <ul className="space-y-2 text-xs">
                <li className="flex justify-between">
                  <span className="text-slate-400">Accelerate</span>
                  <span className="font-mono-num font-bold text-white">W / Arrow Up</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Brake / Slow</span>
                  <span className="font-mono-num font-bold text-white">S / Arrow Down</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Steer Left / Right</span>
                  <span className="font-mono-num font-bold text-white">A, D / Left, Right</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Nitro Boost</span>
                  <span className="font-mono-num font-bold text-[#00d4ff]">Space</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Switch Camera</span>
                  <span className="font-mono-num font-bold text-white">C</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Pause / Resume</span>
                  <span className="font-mono-num font-bold text-white">Escape / P</span>
                </li>
              </ul>
            </div>

            <div className="bg-[#0e1526] border border-slate-800 p-4">
              <div className="flex items-center gap-2 font-display font-bold text-white uppercase text-xs tracking-wider mb-3">
                <Smartphone className="w-4 h-4 text-[#ff6a00]" /> Mobile & Touch
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Use the large on-screen left/right steering pads on the bottom-left and the Gas,
                Brake, and Nitro pedals on the bottom-right. You can also enable{' '}
                <span className="text-white font-semibold">Tilt Steering</span> inside Settings on
                supported phones and tablets.
              </p>
            </div>
          </div>

          <div className="bg-[#0e1526] border border-slate-800 p-4 space-y-2">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#ff6a00]">
              Pro Racing Tips
            </h3>
            <ul className="list-disc list-inside text-xs space-y-1.5 text-slate-300">
              <li>
                <span className="text-white font-semibold">Near Misses:</span> Pass close to
                traffic above 75 KM/H to earn instant bonus points, coins, and +12% to +24% Nitro
                recharge (scaling with up to a 4x streak multiplier).
              </li>
              <li>
                <span className="text-white font-semibold">Upgrades Matter:</span> Upgrading Engine,
                Acceleration, Handling, Brakes, and Nitro in the Garage directly boosts top speed,
                cornering grip, and boost velocity.
              </li>
              <li>
                <span className="text-white font-semibold">Watch Lane Changes:</span> Highway
                traffic shifts lanes dynamically—leave an escape lane when boosting!
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About Street Rush 3D"
    >
      <div className="w-full max-w-lg bg-[#0a0f1e] border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-[#9b5cff]" />
            <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
              About STREET RUSH 3D
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close About"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-sm text-slate-300">
          <div className="font-display font-bold text-lg text-white">
            STREET RUSH 3D <span className="text-[#00d4ff] text-xs ml-1">v1.0</span>
          </div>
          <p className="text-xs uppercase tracking-widest text-[#ff6a00] font-bold">
            DRIVE FAST. RULE THE STREETS.
          </p>
          <p className="text-xs leading-relaxed">
            A 100% procedural WebGL & Three.js arcade street racing game built for instant play in
            desktop and mobile browsers. Every 3D vehicle chassis, environment texture, particle
            burst, and engine soundtrack is synthesized in real time with zero external downloads.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-mono-num">
            <div className="bg-[#0e1526] border border-slate-800 p-2.5">
              <div className="text-slate-400">Vehicles</div>
              <div className="text-white font-bold">8 Customizable Cars</div>
            </div>
            <div className="bg-[#0e1526] border border-slate-800 p-2.5">
              <div className="text-slate-400">Tracks</div>
              <div className="text-white font-bold">5 Distinct Worlds</div>
            </div>
            <div className="bg-[#0e1526] border border-slate-800 p-2.5">
              <div className="text-slate-400">Modes</div>
              <div className="text-white font-bold">5 Playable Modes</div>
            </div>
            <div className="bg-[#0e1526] border border-slate-800 p-2.5">
              <div className="text-slate-400">Persistence</div>
              <div className="text-white font-bold">Local Save Data</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
