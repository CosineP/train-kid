import { useEffect, useRef, useState } from 'react';

export const PLOT_OPENED_KEY = 'trainkid-plot-opened-once';

type QdpHelpButtonProps = {
  onClick: () => void;
};

const QdpHelpButton = ({ onClick }: QdpHelpButtonProps) => {
  const isFirstPlotOpen = useRef(!localStorage.getItem(PLOT_OPENED_KEY));
  const [flash, setFlash] = useState(isFirstPlotOpen.current);

  useEffect(() => {
    if (!isFirstPlotOpen.current) return;
    localStorage.setItem(PLOT_OPENED_KEY, '1');
    const durationMs = 2000 + Math.random() * 3000;
    const t = setTimeout(() => setFlash(false), durationMs);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="set-in qdp-help-anchor">
      <button
        type="button"
        className={`qdp-help-btn${flash ? ' qdp-help-btn--flash' : ''}`}
        onClick={onClick}
        aria-label="How to read this plot"
      >
        ?
      </button>
    </div>
  );
};

export default QdpHelpButton;
