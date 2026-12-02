'use client';

import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

export default function QrCodeCanvas({ value, size = 140 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 1,
        color: { dark: '#153e26', light: '#ffffff' },
      },
      () => {}
    );
  }, [value, size]);

  return <canvas ref={canvasRef} className="rounded-lg border border-slate-200 bg-white" />;
}
