import RumLoader from "./rum-loader";
import { rumRelease } from "./release";

// Private release env is resolved on the server and passed as anonymous metadata.
export default function Rum() {
  return <RumLoader build={rumRelease(process.env.ORBIT_RELEASE_SHA)} />;
}
