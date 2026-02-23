import { useState, ReactNode } from 'react';

type ExpandableProps = {
  name: string;
  children: ReactNode;
};

const Expandable = ({ name, children }: ExpandableProps) => {
  const [expanded, setExpanded] = useState(false);

  return <>
    <button type="button" onClick={() => setExpanded(!expanded)} className="expandable">
      {name}
    </button>
    {expanded && children}
  </>;
};

export default Expandable;

