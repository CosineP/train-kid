import { CSSProperties } from "react";
import { getPrimaryColor } from "../util";
import { CURRENT_LOCATION } from "./LocationInput";

const style: CSSProperties = {
  margin: "1em 0 0 0",
  color: "black",
  padding: "1em",
  boxShadow: "#a3197e 4px 4px"
};

const locName = (l: string) => l === CURRENT_LOCATION ? "" : l;

export const DirectionsAppLink = ({ from, to }: { from: string, to: string }) =>
  <div className="set-in"><a className="button" href={`transit://directions?from=${locName(from)}&to=${locName(to)}`} style={{ ...style, background: getPrimaryColor() }}>
    <img src="/transit-app.svg" style={{ height: "2em", display: "block" }} />
    Detailed directions
  </a></div>;

