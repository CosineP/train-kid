import { useState, type Ref } from 'react';
import QDP from './QDP';
import QdpHelpButton from './QdpHelpButton';
import QdpTutorialModal from './QdpTutorialModal';
import { QdpPlotData } from './qdp-tutorial';

type QdpPlotProps = QdpPlotData & {
  animate?: boolean;
  dimmed?: boolean;
  svgRef?: Ref<SVGSVGElement>;
};

const QdpPlot = ({ animate = false, dimmed = false, svgRef, ...plot }: QdpPlotProps) => {
  const [tutorialOpen, setTutorialOpen] = useState(false);

  return (
    <>
      <QdpHelpButton onClick={() => setTutorialOpen(true)} />
      <div style={dimmed ? { opacity: 0.8 } : undefined}>
        <QDP {...plot} animate={animate} svgRef={svgRef} />
      </div>
      {tutorialOpen && (
        <QdpTutorialModal plot={plot} onClose={() => setTutorialOpen(false)} />
      )}
    </>
  );
};

export default QdpPlot;
