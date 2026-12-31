import { theme } from "herdr";
import { colorsFor } from "./logic/colors.js";

/** The layout's colors by what they mean here: Herdr's theme, and our own from colors.json. No color codes anywhere in the code. */
export const ink = () => colorsFor(theme());
