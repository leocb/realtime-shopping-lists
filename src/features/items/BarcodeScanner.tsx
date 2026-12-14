import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { BarcodeFormat } from 'barcode-detector/ponyfill';
import { useTranslation } from 'react-i18next';
import { Camera, Flashlight, FlashlightOff, Focus, ImagePlus, Keyboard, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { continuousFocusFallback } from './focus-mode';
import { cameraFocusPoint } from './focus-point';

type BarcodeScannerProps = {
  onDetected: (barcode: string) => void;
  onClose: () => void;
  mode?: 'barcode' | 'nfce';
};

type Detector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
};

type CameraCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  focusMode?: string[];
};

type FocusPulse = {
  x: number;
  y: number;
};

const BARCODE_FORMATS: BarcodeFormat[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf'];
const QR_FORMATS: BarcodeFormat[] = ['qr_code'];

export function BarcodeScanner({ onDetected, onClose, mode = 'barcode' }: BarcodeScannerProps) {
  const { t } = useTranslation();
  const isNfce = mode === 'nfce';
  const formats = isNfce ? QR_FORMATS : BARCODE_FORMATS;
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const detector = useRef<Detector | null>(null);
  const stopped = useRef(false);
  const focusTimer = useRef<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [focusSupported, setFocusSupported] = useState(false);
  const [continuousFocusSupported, setContinuousFocusSupported] = useState(false);
  const [focusPulse, setFocusPulse] = useState<FocusPulse | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const { BarcodeDetector, setZXingModuleOverrides } =
          await import('barcode-detector/ponyfill');
        setZXingModuleOverrides({
          locateFile: (path: string) => (path.endsWith('.wasm') ? '/zxing_reader.wasm' : path),
        });
        detector.current = new BarcodeDetector({ formats }) as Detector;

        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = media;
        const track = media.getVideoTracks()[0];
        const capabilities = track?.getCapabilities?.() as CameraCapabilities | undefined;
        const focusModes = capabilities?.focusMode;
        const canTapFocus = focusModes?.includes('single-shot') === true;
        const canFocusContinuously = focusModes?.includes('continuous') === true;
        setTorchSupported(capabilities?.torch === true);
        setFocusSupported(canTapFocus);
        setContinuousFocusSupported(canFocusContinuously);

        const fallbackMode = continuousFocusFallback(focusModes);
        if (track && fallbackMode) {
          try {
            // Focus modes are only exposed as advanced camera constraints.
            await track.applyConstraints({
              advanced: [{ focusMode: fallbackMode }],
            } as unknown as MediaTrackConstraints);
          } catch {
            // The camera keeps whatever focus mode it started with.
          }
        }
        if (video.current) {
          video.current.srcObject = media;
          await video.current.play();
        }

        while (!stopped.current && !cancelled) {
          const element = video.current;
          if (element && element.readyState >= 2) {
            const codes = await detector.current.detect(element);
            const code = codes[0]?.rawValue;
            if (code) {
              stopped.current = true;
              onDetected(code);
              return;
            }
          }
          await new Promise((resolve) => window.setTimeout(resolve, 300));
        }
      } catch (scanError) {
        if (cancelled) return;
        const name = scanError instanceof Error ? scanError.name : '';
        setError(
          name === 'NotAllowedError' ? t('scanner.cameraDenied') : t('scanner.cameraFailed'),
        );
      }
    })();

    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [formats, onDetected, t]);

  useEffect(
    () => () => {
      if (focusTimer.current !== null) window.clearTimeout(focusTimer.current);
    },
    [],
  );

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !(track.getSettings().torch ?? torchOn);
    try {
      // Chromium exposes torch on camera tracks but the DOM typings do not.
      await track.applyConstraints({
        advanced: [{ torch: next }],
      } as unknown as MediaTrackConstraints);
      setTorchOn(next);
      setError(null);
    } catch {
      setError(t('scanner.torchFailed'));
    }
  };

  const focusAt = async (event: ReactPointerEvent<HTMLVideoElement>) => {
    if (!event.isPrimary || !focusSupported) return;
    const track = stream.current?.getVideoTracks()[0];
    const element = video.current;
    if (!track || !element) return;

    const rect = element.getBoundingClientRect();
    const focus = cameraFocusPoint(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      { x: rect.width, y: rect.height },
      { x: element.videoWidth || rect.width, y: element.videoHeight || rect.height },
    );

    try {
      // Camera focus points are only available through advanced constraints.
      await track.applyConstraints({
        advanced: [{ focusMode: 'single-shot', points: [focus] }],
      } as unknown as MediaTrackConstraints);
      setFocusPulse({ x: event.clientX - rect.left, y: event.clientY - rect.top });
      if (focusTimer.current !== null) window.clearTimeout(focusTimer.current);
      focusTimer.current = window.setTimeout(() => setFocusPulse(null), 650);
    } catch {
      if (continuousFocusSupported) {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' }],
          } as unknown as MediaTrackConstraints);
        } catch {
          // The camera keeps its current focus mode.
        }
      }
    }
  };

  const decodePhoto = async (file: File) => {
    try {
      const bitmap = await createImageBitmap(file);
      const codes = await detector.current?.detect(bitmap);
      bitmap.close();
      const code = codes?.[0]?.rawValue;
      if (code) {
        stopped.current = true;
        onDetected(code);
      } else {
        setError(t('scanner.notFound'));
      }
    } catch {
      setError(t('scanner.notFound'));
    }
  };

  const submitManual = (event: FormEvent) => {
    event.preventDefault();
    const value = isNfce ? manual.trim() : manual.replace(/\D/g, '');
    if (value.length >= (isNfce ? 1 : 6)) {
      stopped.current = true;
      onDetected(value);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-base font-bold">
          {isNfce ? t('scanner.nfceTitle') : t('scanner.title')}
        </h2>
        <div className="flex items-center gap-2">
          {torchSupported ? (
            <button
              type="button"
              onClick={() => void toggleTorch()}
              aria-label={torchOn ? t('scanner.torchOn') : t('scanner.torchOff')}
              aria-pressed={torchOn}
              className={`grid size-11 place-items-center rounded-2xl transition-colors ${
                torchOn ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {torchOn ? (
                <Flashlight size={18} aria-hidden />
              ) : (
                <FlashlightOff size={18} aria-hidden />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close')}
            className="grid size-11 place-items-center rounded-2xl bg-white/10 hover:bg-white/20"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video
          ref={video}
          muted
          playsInline
          onPointerUp={(event) => void focusAt(event)}
          className="absolute inset-0 size-full touch-none object-cover"
        />
        {focusPulse ? (
          <span
            aria-hidden
            className="pointer-events-none absolute z-10 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/90 bg-white/10"
            style={{ left: focusPulse.x, top: focusPulse.y }}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="h-40 w-80 rounded-3xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-black/60 p-4 backdrop-blur">
          {error ? (
            <p role="alert" className="text-sm font-semibold text-amber-300">
              {error}
            </p>
          ) : null}

          {manualMode ? (
            <form onSubmit={submitManual} className="flex gap-2">
              <input
                type="text"
                inputMode={isNfce ? 'url' : 'numeric'}
                value={manual}
                onChange={(event) => setManual(event.target.value)}
                placeholder={
                  isNfce ? t('scanner.nfceManualPlaceholder') : t('scanner.manualPlaceholder')
                }
                aria-label={
                  isNfce ? t('scanner.nfceManualPlaceholder') : t('scanner.manualPlaceholder')
                }
                className="h-12 min-w-0 flex-1 rounded-2xl border border-white/20 bg-white/10 px-4 text-sm outline-none"
              />
              <Button type="submit" className="px-4">
                {t('scanner.useCode')}
              </Button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20">
                <ImagePlus size={16} aria-hidden />
                {t('scanner.photo')}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void decodePhoto(file);
                  }}
                />
              </label>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setManualMode(true)}
                className="border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <Keyboard size={16} aria-hidden />
                {isNfce ? t('scanner.nfceManual') : t('scanner.manual')}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/70">
            <p className="flex items-center gap-2">
              <Camera size={14} aria-hidden />
              {isNfce ? t('scanner.nfceHint') : t('scanner.hint')}
            </p>
            {focusSupported ? (
              <p className="flex items-center gap-2">
                <Focus size={14} aria-hidden />
                {t('scanner.focusHint')}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
