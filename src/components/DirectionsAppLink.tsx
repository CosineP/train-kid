import { CSSProperties } from "react";
import { getPrimaryColor } from "../util";

const style: CSSProperties = {
  margin: "1em 0 0 0",
  color: "black",
  padding: "1em",
  boxShadow: "#a3197e 4px 4px"
};

export const DirectionsAppLink = ({ from, to }: { from: string, to: string }) =>
  <a className="button" href={`transit://directions?from=${from},ma&to=${to},ma`} style={{ ...style, background: getPrimaryColor() }}>
    <img src="/transit-app.svg" style={{ height: "2em", display: "block" }} />
    Detailed directions
  </a>;

