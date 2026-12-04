import { useEffect, useRef, useState } from 'react';

interface Props {
  valor: number;
  decimales?: boolean;
  prefijo?: string;
  className?: string;
}

/**
 * Contador que anima de 0 al valor final. Respeta prefers-reduced-motion.
 */
export function ContadorAnimado({ valor, decimales = false, prefijo = '', className }: Props) {
  const [actual, setActual] = useState(0);
  const marco = useRef<number | null>(null);

  useEffect(() => {
    const reducido =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducido || valor === 0) {
      setActual(valor);
      return;
    }

    const inicio = performance.now();
    const duracion = 650;

    const paso = (ahora: number) => {
      const progreso = Math.min(1, (ahora - inicio) / duracion);
      const suave = 1 - Math.pow(1 - progreso, 3);
      setActual(valor * suave);
      if (progreso < 1) {
        marco.current = requestAnimationFrame(paso);
      }
    };

    marco.current = requestAnimationFrame(paso);
    return () => {
      if (marco.current !== null) cancelAnimationFrame(marco.current);
    };
  }, [valor]);

  const formateado = decimales ? actual.toFixed(2) : Math.round(actual).toString();

  return (
    <span className={`num ${className ?? ''}`}>
      {prefijo}
      {formateado}
    </span>
  );
}
