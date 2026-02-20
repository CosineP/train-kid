import { CSSProperties } from "react";
import { getPrimaryColor } from "../util";
import { CURRENT_LOCATION } from "./LocationInput";

const locName = (l: string) => l === CURRENT_LOCATION ? "" : l;

export const DirectionsAppLink = ({ from, to }: { from: string, to: string }) =>
  <div className="set-in"><a className="button" href={`transit://directions?from=${locName(from)}&to=${locName(to)}`}>
    <img src="/transit-app.svg" style={{ height: "2em", display: "block" }} />
    Detailed directions
  </a></div>;

