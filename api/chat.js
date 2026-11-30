// This dedicated test branch must never access the private AI tunnel.
export default function disabled(_request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.status(404).json({error:"Not available in OAuth Preview"});
}
