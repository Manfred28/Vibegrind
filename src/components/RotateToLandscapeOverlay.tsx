import { RotateCw } from 'lucide-react';

/** Shown during a sortie on touch devices held in portrait; the sim is paused until rotated. */
export function RotateToLandscapeOverlay() {
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#04080F]/92 p-6 text-center"
      role="alertdialog"
      aria-live="assertive"
      aria-label="Rotate your device to landscape"
    >
      <RotateCw className="h-12 w-12 text-[#D4A048] animate-spin [animation-duration:2.4s]" aria-hidden />
      <p className="font-display text-lg text-[#F4EFE6]">Turn your phone sideways</p>
      <p className="max-w-[18rem] text-sm text-[#CBD5E1]">
        The sky arena is wide. Flying in landscape keeps bullets and Barnaby big enough to read. The
        sortie is paused until you rotate.
      </p>
    </div>
  );
}
