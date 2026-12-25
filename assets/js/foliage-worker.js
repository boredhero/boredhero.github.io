// The worker and the page build the same deterministic garden layout.
// Only the seasonal sizes and the finished density bytes cross threads.
import { leaves } from "./ascii/garden/foliage.js";

self.onmessage = ({ data }) => {
  const map = leaves(data);
  self.postMessage(map, [map.buffer]);
};
