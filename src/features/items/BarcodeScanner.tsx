import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { BarcodeFormat } from 'barcode-detector/ponyfill';
import { useTranslation } from 'react-i18next';
import { Camera, ImagePlus, Keyboard, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';

type BarcodeScannerProps = {
  onDetected: (barcode: string) => void;
  onClose: () => void;
};

type Detector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
};

const FORMATS: BarcodeFormat[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf'];

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const detector = useRef<Detector | null>(null);
  const stopped = useRef(false);

  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [manualMode, setManualMode] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const { BarcodeDetector, setZXingModuleOverrides } =
          await import('barcode-detector/ponyfill');
        setZXingModuleOverrides({
          locateFile: (path: string) => (path.endsWith('.wasm') ? '/zxing_reader.wasm' : path),
        });
        detector.current = new BarcodeDetector({ formats: FORMATS }) as Detector;

        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = media;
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
  }, [onDetected, t]);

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
    const digits = manual.replace(/\D/g, '');
    if (digits.length >= 6) {
      stopped.current = true;
      onDetected(digits);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-base font-bold">{t('scanner.title')}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('actions.close')}
          className="grid size-11 place-items-center rounded-2xl bg-white/10 hover:bg-white/20"
        >
          <X size={18} aria-hidden />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={video} muted playsInline className="absolute inset-0 size-full object-cover" />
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
                inputMode="numeric"
                value={manual}
                onChange={(event) => setManual(event.target.value)}
                placeholder={t('scanner.manualPlaceholder')}
                aria-label={t('scanner.manualPlaceholder')}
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
                {t('scanner.manual')}
              </Button>
            </div>
          )}

          <p className="flex items-center gap-2 text-xs text-white/70">
            <Camera size={14} aria-hidden />
            {t('scanner.hint')}
          </p>
        </div>
      </div>
    </div>
  );
}
