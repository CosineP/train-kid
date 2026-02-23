import { useState, ReactNode } from 'react';

type ExpandableProps = {
  name: string;
  children: ReactNode;
};

const Expandable = ({ name, children }: ExpandableProps) => {
  const [expanded, setExpanded] = useState(false);

  return <>
    <button type="button" onClick={() => setExpanded(!expanded)} className="expandable set-in" style={{ backgroundColor: 'transparent' }}>
       <span style={{ paddingRight: '0.5em' }}>{expanded ? '▾' : '▸'}</span>
       <span style={{ textDecoration: 'underline' }}>{name}</span>
    </button>
    {expanded && children}
  </>;
};

export default Expandable;

