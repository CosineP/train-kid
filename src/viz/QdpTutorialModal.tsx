import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import QDP from './QDP';
import { QdpPlotData, tutorialStepsFor, TUTORIAL_STEP_COUNT } from './qdp-tutorial';
import { centerPeakInScrollContainer, peakIndexForBuckets } from './plot-scroll';

type QdpTutorialModalProps = {
  plot: QdpPlotData;
  onClose: () => void;
};

const QdpTutorialModal = ({ plot, onClose }: QdpTutorialModalProps) => {
  const [step, setStep] = useState(0);
  const steps = useMemo(() => tutorialStepsFor(plot), [plot]);
  const current = steps[step];
  const plotContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hasCenteredRef = useRef(false);

  useLayoutEffect(() => {
    if (hasCenteredRef.current) return;

    const scrollContainer = plotContainerRef.current;
    const svg = svgRef.current;
    if (!scrollContainer || !svg) return;

    const peakIndex = peakIndexForBuckets(plot.buckets);
    if (peakIndex >= 0) {
      centerPeakInScrollContainer(svg, scrollContainer, peakIndex);
      hasCenteredRef.current = true;
    }
  }, [plot]);

  const isLast = step === TUTORIAL_STEP_COUNT - 1;

  return (
    <div className="qdp-modal-backdrop" onClick={onClose}>
      <div className="qdp-modal" onClick={e => e.stopPropagation()}>
        <button
          type="button"
          className="qdp-modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        <div className="qdp-modal-body">
          <div className="qdp-modal-plot" ref={plotContainerRef}>
            <QDP
              {...plot}
              animate={false}
              orderedVisibleKeys={current.orderedKeys}
              svgRef={svgRef}
            />
          </div>
          <p className="qdp-modal-text">{current.text}</p>
        </div>
        <div className="qdp-modal-nav">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(s => s - 1)}
            >
              Back
            </button>
          ) : (
            <span />
          )}
          <span className="qdp-modal-step">{step + 1} / {TUTORIAL_STEP_COUNT}</span>
          <button
            type="button"
            onClick={() => isLast ? onClose() : setStep(s => s + 1)}
          >
            {isLast ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QdpTutorialModal;
