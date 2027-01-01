// What the content policy of a page doesn't reach: WebRTC could send what a module reads to anywhere. In the preview nothing needs it, so it goes before anything of the module
// runs. (A frame inside the frame has it still, but is a stranger to it and runs no script of its own.)
const WAYS = ['RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'RTCIceTransport'];

/** world: globalThis of the frame. */
export function closeWays(world) {
  for (const name of WAYS) delete world[name];
}
