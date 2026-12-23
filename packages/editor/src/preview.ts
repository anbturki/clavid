import "./no-eval";
import { mountPlayer } from "clavid-engine/preview";

const root = document.getElementById("root");
if (root) mountPlayer(root);
